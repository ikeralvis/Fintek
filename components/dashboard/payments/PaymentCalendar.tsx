'use client';

import { eachDayOfInterval, endOfMonth, format, getDay, startOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ServiceLogo } from '@/components/ui/service-logo';
import { cn } from '@/lib/utils';
import type { Occurrence } from '@/lib/paymentSchedule';

type Item = { id: string; name: string; amount: number; billing_cycle: string; next_payment_date: string; status: string };
type Category = { icon?: string; color?: string };

const EASE = [0.16, 1, 0.3, 1] as const;

/** Mes en cuadrícula con el logo de cada pago en su día. Tocar un día lo selecciona. */
export default function PaymentCalendar<T extends Item>({ month, direction, onMove, canGoBack, occurrences, selected, onSelect, categoryOf }: {
  month: Date;
  /** Hacia dónde se ha navegado, para deslizar la cuadrícula en ese sentido. */
  direction: number;
  onMove: (step: -1 | 1) => void;
  canGoBack: boolean;
  occurrences: Occurrence<T>[];
  selected: string | null;
  onSelect: (date: string | null) => void;
  categoryOf: (sub: T) => Category | null;
}) {
  const reduce = useReducedMotion();
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const offset = (getDay(days[0]) + 6) % 7;
  const today = format(new Date(), 'yyyy-MM-dd');
  const shift = reduce ? 0 : 24;

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => onMove(-1)} disabled={!canGoBack} aria-label="Mes anterior" className="rounded-full p-2 hover:bg-muted disabled:opacity-25">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="text-sm font-semibold capitalize text-foreground">{format(month, 'MMMM yyyy', { locale: es })}</h2>
        <button type="button" onClick={() => onMove(1)} aria-label="Mes siguiente" className="rounded-full p-2 hover:bg-muted">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 pb-1 text-center text-[10px] font-semibold text-muted-foreground">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => <span key={d}>{d}</span>)}
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={format(month, 'yyyy-MM')}
          initial={{ opacity: 0, x: direction * shift }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -direction * shift }}
          transition={{ duration: 0.22, ease: EASE }}
          className="grid grid-cols-7 gap-1"
        >
          {Array.from({ length: offset }, (_, i) => <span key={`hueco-${i}`} />)}
          {days.map(day => {
            const date = format(day, 'yyyy-MM-dd');
            const list = occurrences.filter(o => o.date === date);
            const active = selected === date;
            return (
              <button
                key={date}
                type="button"
                onClick={() => onSelect(active ? null : date)}
                aria-pressed={active}
                aria-label={`${format(day, 'd MMMM', { locale: es })}${list.length ? `: ${list.map(o => o.sub.name).join(', ')}` : ''}`}
                className={cn(
                  'flex h-14 flex-col items-center justify-start gap-0.5 rounded-xl pt-1 transition-[background-color,transform] duration-150 ease-out active:scale-95 motion-reduce:transform-none md:h-16',
                  active ? 'bg-primary text-primary-foreground' : list.length ? 'bg-muted/70 hover:bg-muted' : 'hover:bg-muted/50',
                )}
              >
                <span className={cn('text-[11px] tabular-nums', date === today && !active && 'rounded-full bg-primary px-1.5 font-bold text-primary-foreground')}>
                  {day.getDate()}
                </span>
                {list.length > 0 && (
                  <span className={cn('relative', list[0].done && 'opacity-40')}>
                    <ServiceLogo name={list[0].sub.name} category={categoryOf(list[0].sub)} size="xs" />
                    {list.length > 1 && (
                      <span className="absolute -right-2 -top-1 rounded-full bg-foreground px-1 text-[9px] font-bold leading-4 text-background">+{list.length - 1}</span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
