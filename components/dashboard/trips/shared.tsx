'use client';

import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { cn, formatCurrency } from '@/lib/utils';

export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-muted p-1">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn('relative min-h-9 flex-1 rounded-lg px-3 text-sm font-medium transition-colors', active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-lg border border-border bg-card"
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.35, bounce: 0.1 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export type Category = { id: string; name: string; icon?: string; color?: string };

/** Icono de la categoría con el color que le puso el usuario, como en el resto de la app. */
export function CategoryBadge({ category, className }: { category?: Category; className?: string }) {
  const color = category?.color;
  return (
    <span
      className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted', className)}
      style={color ? { backgroundColor: `${color}1F` } : undefined}
      aria-hidden
    >
      <CategoryIcon name={category?.icon} className="h-4 w-4" style={{ color: color || 'var(--muted-foreground)' }} />
    </span>
  );
}

export type Bar = { key: string; label: string; value: number; icon?: React.ReactNode; hint?: string; color?: string };

/** Barras horizontales: una sola serie, así que un solo color y sin leyenda. */
export function Bars({ bars }: { bars: Bar[] }) {
  const max = Math.max(1, ...bars.map(b => b.value));
  return (
    <ul className="space-y-3">
      {bars.map(b => (
        <li key={b.key}>
          <div className="mb-1 flex items-center gap-2 text-sm">
            {b.icon}
            <span className="min-w-0 flex-1 truncate text-foreground">
              {b.label}
              {b.hint && <span className="ml-1.5 text-xs text-muted-foreground">{b.hint}</span>}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{formatCurrency(b.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full origin-left rounded-full bg-[var(--trip)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-x-0 motion-reduce:transition-none"
              style={{ width: `${(Math.max(0, b.value) / max) * 100}%`, backgroundColor: b.color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-base font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Entrada escalonada de una lista (solo al montar). */
export const enter = (i: number) => ({
  className: 'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both duration-300 ease-out motion-reduce:animate-none',
  style: { animationDelay: `${Math.min(i, 8) * 40}ms` },
});

export function LoadError({ missingTable, onRetry }: { missingTable: boolean; onRetry: () => void }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-6 text-center">
      <p className="text-sm font-medium text-foreground">
        {missingTable ? 'Falta preparar la base de datos' : 'No se han podido cargar los viajes'}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {missingTable ? 'Ejecuta sql/trips.sql en el SQL Editor de Supabase y vuelve a intentarlo.' : 'Comprueba la conexión y vuelve a intentarlo.'}
      </p>
      <button type="button" onClick={onRetry} className="mt-4 min-h-10 rounded-xl bg-muted px-4 text-sm font-semibold text-foreground">Reintentar</button>
    </div>
  );
}
