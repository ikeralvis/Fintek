'use client';

import { motion, useReducedMotion } from 'motion/react';
import { formatCurrency } from '@/lib/utils';

const EASE = [0.16, 1, 0.3, 1] as const;

export type Slice = { id: string; name: string; value: number; color: string };

/** Anillo con lo que pesa cada pago al mes. */
export function PaymentRing({ slices, caption }: { slices: Slice[]; caption?: React.ReactNode }) {
  const reduce = useReducedMotion();
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return null;
  const R = 42;
  const LENGTH = 2 * Math.PI * R;
  const gap = slices.length > 1 ? 1.5 : 0;

  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">En qué se va cada mes</h2>
      <div className="relative mx-auto mt-3 h-44 w-44">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label="Reparto mensual de los pagos">
          {slices.map((s, i) => {
            const length = (s.value / total) * LENGTH;
            const start = slices.slice(0, i).reduce((a, x) => a + (x.value / total) * LENGTH, 0);
            return (
              <motion.circle
                key={s.id}
                cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="11"
                strokeDashoffset={-start}
                initial={reduce ? false : { strokeDasharray: `0 ${LENGTH}` }}
                animate={{ strokeDasharray: `${Math.max(0.5, length - gap)} ${LENGTH}` }}
                transition={{ duration: 0.6, delay: i * 0.04, ease: EASE }}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-black tabular-nums text-foreground">{formatCurrency(total)}</span>
          <span className="text-[11px] text-muted-foreground">al mes</span>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5">
        {slices.slice(0, 6).map(s => (
          <li key={s.id} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="min-w-0 flex-1 truncate text-foreground">{s.name}</span>
            <span className="tabular-nums text-muted-foreground">{Math.round((s.value / total) * 100)} %</span>
            <span className="w-20 text-right font-semibold tabular-nums text-foreground">{formatCurrency(s.value)}</span>
          </li>
        ))}
        {slices.length > 6 && <li className="text-xs text-muted-foreground">y {slices.length - 6} más</li>}
      </ul>
      {caption && <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">{caption}</p>}
    </section>
  );
}

export type MonthBar = { key: string; label: string; expense: number; saving: number };

/** Lo que saldrá en los próximos meses: los pagos anuales se ven como picos. */
export function UpcomingMonths({ months, selected, onSelect }: { months: MonthBar[]; selected: string; onSelect: (key: string) => void }) {
  const reduce = useReducedMotion();
  const max = Math.max(...months.map(m => m.expense + m.saving));
  if (max <= 0) return null;
  const height = (v: number) => `${(v / max) * 100}%`;

  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">Próximos meses</h2>
      <div className="mt-1 flex gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Gastos</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-secondary-500" />Ahorro</span>
      </div>
      <div className="mt-3 flex gap-2">
        {months.map((m, i) => (
          <button
            key={m.key}
            type="button"
            onClick={() => onSelect(m.key)}
            aria-pressed={selected === m.key}
            title={`Gastos ${formatCurrency(m.expense)} · Ahorro ${formatCurrency(m.saving)}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{Math.round(m.expense + m.saving)}€</span>
            <span className="flex h-24 w-full flex-col justify-end gap-0.5">
              {(['saving', 'expense'] as const).map(kind => (
                <motion.span
                  key={kind}
                  initial={reduce ? false : { height: 0 }}
                  animate={{ height: height(m[kind]) }}
                  transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
                  className={`block w-full rounded-md ${kind === 'saving' ? 'bg-secondary-500' : 'bg-primary'} ${selected === m.key ? '' : 'opacity-40'}`}
                />
              ))}
            </span>
            <span className="text-[10px] capitalize text-muted-foreground">{m.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
