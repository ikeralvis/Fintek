-- =====================================================================================
-- Varios tokens de atajo por usuario, cada uno con su nombre y su cuenta.
-- Ejecutar en el SQL Editor de Supabase ANTES de desplegar el código que lo usa.
-- Requiere sql/import_and_payment_inbox.sql. Es idempotente. El token que ya exista sigue valiendo.
-- =====================================================================================

begin;

alter table public.api_tokens
  add column if not exists name text not null default 'Mi atajo'
  check (char_length(name) between 1 and 40);

alter table public.api_tokens drop constraint if exists api_tokens_user_id_key;

create index if not exists idx_api_tokens_user on public.api_tokens (user_id, created_at);

commit;
