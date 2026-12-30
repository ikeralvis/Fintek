'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { formatCurrency } from '@/lib/utils';
import type { SpendPace } from '@/lib/homeWidgets';
import type { HomeCategory } from '@/lib/homeInsights';

/** Gasto acumulado del mes contra el mismo día del mes pasado, y en qué se está yendo. */
export default function SpendPaceCard({ pace, categories }: { pace: SpendPace | null; categories: HomeCategory[] }) {
  const reduce = useReducedMotion();
  if (!pace) return <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" aria-busy="true" />;

  const max = Math.max(1, ...pace.current, ...pace.previous);
  const line = (values: number[]) =>
    values.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / 30) * 300},${96 - (v / max) * 92}`).join(' ');
  const diff = pace.total - pace.previousSameDay;
  const top = pace.categories.slice(0, 4);

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">Ritmo de gasto</h2>
        <Link href="/dashboard/estadisticas" className="text-xs font-semibold text-muted-foreground hover:text-foreground">Estadísticas</Link>
      </div>
      <p className="mt-2 text-2xl font-black tracking-tight tabular-nums text-foreground">{formatCurrency(pace.total)}</p>
      {pace.previousSameDay > 0 && (
        <p className="text-xs text-muted-foreground">
          <span className={`font-semibold tabular-nums ${diff > 0 ? 'text-accent-600 dark:text-accent-400' : 'text-secondary-600 dark:text-secondary-400'}`}>
            {formatCurrency(Math.abs(diff))} {diff > 0 ? 'más' : 'menos'}
          </span>{' '}
          que a estas alturas del mes pasado
        </p>
      )}

      <div className="mt-3 lg:grid lg:grid-cols-2 lg:items-center lg:gap-6">
        <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label="Gasto acumulado de este mes y del anterior">
          <path d={line(pace.previous)} fill="none" className="stroke-border" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <motion.path
            d={line(pace.current)} fill="none" className="stroke-foreground" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke"
            initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}
          />
        </svg>

        {top.length > 0 && (
          <ul className="mt-4 space-y-2.5 lg:mt-0">
            {top.map(c => {
              const category = categories.find(x => x.id === c.categoryId) as (HomeCategory & { icon?: string; color?: string }) | undefined;
              const color = category?.color || 'var(--muted-foreground)';
              return (
                <li key={c.categoryId ?? 'sin'} className="flex items-center gap-2.5">
                  <CategoryIcon name={category?.icon} className="h-4 w-4 shrink-0" style={{ color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="truncate text-foreground">{category?.name ?? 'Sin categoría'}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatCurrency(c.amount)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <motion.div className="h-full rounded-full" style={{ backgroundColor: color }} initial={reduce ? false : { width: 0 }} animate={{ width: `${(c.amount / top[0].amount) * 100}%` }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
