-- =====================================================================================
-- Viajes: viajes y movimientos vinculados.
-- Ejecutar ENTERO en el SQL Editor de Supabase ANTES de desplegar el código que lo usa.
-- Es idempotente: se puede re-ejecutar.
--
-- La propiedad se garantiza con claves foráneas compuestas (id, user_id): un vínculo solo puede
-- unir un viaje y un movimiento del MISMO usuario, pase lo que pase con las políticas.
-- =====================================================================================

begin;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  country_code text null check (country_code ~ '^[A-Z]{2}$'),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  constraint trips_dates_check check (end_date >= start_date and end_date - start_date <= 366),
  constraint trips_id_user_key unique (id, user_id)
);

create unique index if not exists transactions_id_user_key on public.transactions (id, user_id);

-- Un movimiento pertenece como mucho a un viaje (así las estadísticas no cuentan nada dos veces).
create table if not exists public.trip_transactions (
  transaction_id uuid primary key,
  trip_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade
);

create index if not exists idx_trips_user on public.trips (user_id, start_date desc);
create index if not exists idx_trip_transactions_trip on public.trip_transactions (trip_id);

alter table public.trips enable row level security;
alter table public.trip_transactions enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['trips', 'trip_transactions'] loop
    execute format('drop policy if exists own_select on public.%I', t);
    execute format('drop policy if exists own_insert on public.%I', t);
    execute format('drop policy if exists own_update on public.%I', t);
    execute format('drop policy if exists own_delete on public.%I', t);
    execute format('create policy own_select on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_update on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

commit;
