-- Gastos compartidos y reembolsos.
--
--  * shared_amount: parte del gasto que paga otra persona (el movimiento sigue siendo el importe
--    completo que salió de la cuenta, así el saldo cuadra con el banco). Tu gasto real es
--    amount - shared_amount y es el que cuenta en Estadísticas, Presupuestos y Avisos.
--  * reimburses_id: en un ingreso, indica a qué gasto compartido corresponde (es un reembolso).
--    Un reembolso entra en la cuenta pero NO cuenta como ingreso en las estadísticas.
--
-- Idempotente: se puede re-ejecutar. Ejecutar en el SQL Editor de Supabase.

alter table public.transactions
  add column if not exists shared_amount numeric(12, 2) not null default 0,
  add column if not exists reimburses_id uuid null references public.transactions (id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'transactions_shared_amount_check') then
    alter table public.transactions
      add constraint transactions_shared_amount_check
      check (shared_amount >= 0 and shared_amount <= amount);
  end if;
end $$;

create index if not exists idx_transactions_reimburses_id
  on public.transactions (reimburses_id) where reimburses_id is not null;
