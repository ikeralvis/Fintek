-- =====================================================================================
-- Importación en un solo paso y pagos pendientes de confirmar (atajo de Apple Pay).
-- Ejecutar ENTERO en el SQL Editor de Supabase ANTES de desplegar el código que lo usa.
-- Requiere sql/2026-11_security_hardening.sql. Es idempotente: se puede re-ejecutar.
-- =====================================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Importación atómica
-- ---------------------------------------------------------------------------
-- Marca cada importación para que reintentarla (p. ej. si se corta la red) no repita nada.
create table if not exists public.import_batches (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.import_batches enable row level security;
drop policy if exists own_select on public.import_batches;
drop policy if exists own_insert on public.import_batches;
create policy own_select on public.import_batches for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.import_batches for insert to authenticated with check (user_id = (select auth.uid()));

-- p_rows: [{ "amount", "date", "description", "category_id", "type": "income"|"expense"|"transfer",
--            "other_account_id", "direction": "in"|"out" }]
-- Todo o nada. Devuelve false si esa importación ya se había hecho.
create or replace function public.import_movements(p_import_id uuid, p_account_id uuid, p_rows jsonb)
returns boolean language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r record;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then
    raise exception 'Importación no válida';
  end if;

  insert into import_batches (id, user_id) values (p_import_id, v_uid) on conflict (id) do nothing;
  if not found then
    return false;
  end if;

  for r in
    select * from jsonb_to_recordset(p_rows) as x(
      amount numeric, date date, description text, category_id uuid,
      type text, other_account_id uuid, direction text)
  loop
    if r.amount is null or r.amount <= 0 or r.date is null then
      raise exception 'Hay una fila sin importe o sin fecha';
    end if;

    if r.type = 'transfer' then
      -- Es historia que ya ocurrió en el banco: no se exige saldo.
      perform public.create_transfer(
        case when r.direction = 'out' then p_account_id else r.other_account_id end,
        case when r.direction = 'out' then r.other_account_id else p_account_id end,
        r.amount, r.date, r.description, r.category_id, false, null);
    elsif r.type in ('income', 'expense') then
      insert into transactions (user_id, account_id, category_id, amount, type, description, transaction_date)
      values (v_uid, p_account_id, r.category_id, r.amount, r.type, r.description, r.date);
    else
      raise exception 'Tipo de movimiento no válido';
    end if;
  end loop;

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Token del atajo (solo se guarda su huella SHA-256)
-- ---------------------------------------------------------------------------
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  token_hash text not null unique,
  account_id uuid null references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz null
);
alter table public.api_tokens enable row level security;
drop policy if exists own_select on public.api_tokens;
drop policy if exists own_insert on public.api_tokens;
drop policy if exists own_update on public.api_tokens;
drop policy if exists own_delete on public.api_tokens;
create policy own_select on public.api_tokens for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.api_tokens for insert to authenticated
  with check (user_id = (select auth.uid()) and public.owns_account(account_id));
create policy own_update on public.api_tokens for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_account(account_id));
create policy own_delete on public.api_tokens for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Pagos pendientes de confirmar (no tocan saldos hasta que se confirman)
-- ---------------------------------------------------------------------------
create table if not exists public.pending_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid null references public.accounts (id) on delete set null,
  category_id uuid null references public.categories (id) on delete set null,
  amount numeric(12, 2) null check (amount is null or amount > 0), -- null: el atajo no lo envió
  description text not null,
  transaction_date date not null,
  card text null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'discarded')),
  created_at timestamptz not null default now()
);
create index if not exists idx_pending_transactions_user
  on public.pending_transactions (user_id, status, created_at desc);
alter table public.pending_transactions enable row level security;
drop policy if exists own_select on public.pending_transactions;
drop policy if exists own_update on public.pending_transactions;
drop policy if exists own_delete on public.pending_transactions;
drop policy if exists own_insert on public.pending_transactions;
create policy own_select on public.pending_transactions for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.pending_transactions for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_account(account_id) and public.owns_category(category_id));
create policy own_delete on public.pending_transactions for delete to authenticated using (user_id = (select auth.uid()));
-- Sin política de INSERT: solo escribe el servidor (service_role) tras comprobar el token.

-- Confirma un pendiente: lo marca y crea el gasto a la vez, así no se puede confirmar dos veces.
create or replace function public.confirm_pending_transaction(
  p_id uuid, p_account_id uuid, p_category_id uuid, p_amount numeric, p_date date, p_description text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;
  if p_account_id is null or p_amount is null or p_amount <= 0 or p_date is null then
    raise exception 'Faltan la cuenta, el importe o la fecha';
  end if;

  update pending_transactions set status = 'confirmed'
   where id = p_id and user_id = v_uid and status = 'pending';
  if not found then
    raise exception 'Ese pago ya no está pendiente';
  end if;

  insert into transactions (user_id, account_id, category_id, amount, type, description, transaction_date)
  values (v_uid, p_account_id, p_category_id, p_amount, 'expense', nullif(trim(p_description), ''), p_date)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.import_movements(uuid, uuid, jsonb),
  public.confirm_pending_transaction(uuid, uuid, uuid, numeric, date, text)
  from public, anon;
grant execute on function public.import_movements(uuid, uuid, jsonb),
  public.confirm_pending_transaction(uuid, uuid, uuid, numeric, date, text)
  to authenticated;

commit;
