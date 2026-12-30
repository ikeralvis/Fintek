-- Preferencias del usuario (sugerencias de categoría, reglas propias y avisos).
-- Ejecutar a mano en el SQL Editor de Supabase. Se puede repetir sin efectos.
begin;

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32768),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists own_rows on public.user_preferences;
create policy own_rows on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.user_preferences from anon;
grant select, insert, update, delete on public.user_preferences to authenticated;

commit;
