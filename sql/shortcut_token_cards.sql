  -- =====================================================================================
  -- Color de la tarjeta de cada atajo, para distinguirlos de un vistazo.
  -- Ejecutar en el SQL Editor de Supabase ANTES de desplegar el código que lo usa.
  -- Requiere sql/shortcut_multiple_tokens.sql. Es idempotente. Los tokens que ya existan siguen valiendo.
  -- =====================================================================================
  
  alter table public.api_tokens
    add column if not exists color text not null default '#27272a'
    check (color ~ '^#[0-9a-fA-F]{6}$');
