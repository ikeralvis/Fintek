'use client';

import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { NumericInput } from '@/components/ui/numeric-input';
import { cn, formatCurrency } from '@/lib/utils';
import { pendingReimbursements, type SharedFormState } from '@/lib/sharedExpenses';

type Tx = {
  id: string;
  type: string;
  amount: number | string;
  description?: string | null;
  transaction_date: string;
  shared_amount?: number | string | null;
  reimburses_id?: string | null;
};

type Props = {
  type: 'expense' | 'income' | 'transfer';
  /** Importe total del movimiento (ya parseado). */
  amount: number;
  value: SharedFormState;
  onChange: (next: SharedFormState) => void;
  /** Movimientos conocidos, para listar los gastos compartidos pendientes de cobro. */
  transactions: Tx[];
  /** Al editar: el propio movimiento no cuenta como reembolso ya recibido. */
  excludeId?: string;
  /** Al elegir un gasto pendiente en un ingreso vacío, se rellena con lo que falta por cobrar. */
  onPickPending?: (pending: number) => void;
};

function Toggle({ checked, onClick, label, hint }: { checked: boolean; onClick: () => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 p-3 text-left transition-all hover:bg-muted/60 active:scale-[0.99]"
    >
      <span className="flex min-w-0 items-center gap-2">
        <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-foreground">{label}</span>
          {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
        </span>
      </span>
      <span className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-muted-foreground/30')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[1.1rem]' : 'left-0.5')} />
      </span>
    </button>
  );
}

export default function SharedExpenseFields({ type, amount, value, onChange, transactions, excludeId, onPickPending }: Props) {
  const pending = useMemo(
    () => (type === 'income' ? pendingReimbursements(transactions.filter(t => t.id !== excludeId)) : []),
    [type, transactions, excludeId],
  );

  if (type === 'transfer') return null;

  if (type === 'expense') {
    const others = Number.parseFloat(value.othersAmount) || 0;
    const mine = Math.max(0, amount - others);
    return (
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Toggle
          checked={value.shared}
          onClick={() => onChange({ ...value, shared: !value.shared })}
          label="Gasto compartido"
          hint="Otra persona pone parte del importe"
        />
        {value.shared && (
          <div className="space-y-2 border-t border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Parte de otros</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => amount > 0 && onChange({ ...value, othersAmount: String(Math.round((amount / 2) * 100) / 100) })}
                  className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                >
                  Mitad
                </button>
                <NumericInput
                  value={value.othersAmount}
                  onValueChange={v => onChange({ ...value, othersAmount: v })}
                  placeholder="0,00"
                  wrapperClassName="w-28"
                  className="w-full rounded-xl border border-border bg-muted/60 px-3 py-2 text-right text-sm font-bold tabular-nums outline-none focus:bg-card focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-muted-foreground">Tu parte</span>
              <span className="font-bold tabular-nums text-foreground">{formatCurrency(mine)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              La cuenta baja {formatCurrency(amount)}; en estadísticas y presupuestos solo cuenta tu parte.
            </p>
          </div>
        )}
      </div>
    );
  }

  // Ingreso
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <Toggle
        checked={value.reimbursement}
        onClick={() => onChange({ ...value, reimbursement: !value.reimbursement, reimbursesId: '' })}
        label="Es un reembolso"
        hint="Devuelve un gasto compartido; solo lo que sobre cuenta como ingreso"
      />
      {value.reimbursement && (
        <div className="border-t border-border p-2">
          {pending.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">
              No hay gastos compartidos pendientes de cobro. Marca un gasto como "Gasto compartido" primero.
            </p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {pending.map(p => {
                const selected = value.reimbursesId === p.expense.id;
                return (
                  <button
                    key={p.expense.id}
                    type="button"
                    onClick={() => {
                      onChange({ ...value, reimbursesId: p.expense.id });
                      if (!amount) onPickPending?.(p.pending);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition-all',
                      selected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{p.expense.description?.trim() || 'Gasto compartido'}</span>
                      <span className={cn('block text-xs', selected ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                        {p.expense.transaction_date.slice(0, 10)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold tabular-nums">{formatCurrency(p.pending)}</span>
                      <span className={cn('block text-[11px]', selected ? 'text-primary-foreground/70' : 'text-muted-foreground')}>pendiente</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
