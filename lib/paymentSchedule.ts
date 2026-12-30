/**
 * Calendario de los pagos automáticos. Funciones puras: qué días cae cada pago en un mes.
 */
import { addMonths, addWeeks, addYears, endOfMonth, format, parseISO, startOfMonth } from 'date-fns';

export type ScheduledPayment = {
  id: string;
  amount: number;
  billing_cycle: string;
  next_payment_date: string;
  status: string;
  created_at?: string | null;
};

export type Occurrence<T> = { sub: T; date: string; done: boolean };

/** Importe equivalente por mes, según la frecuencia. */
export function toMonthly(sub: { amount: number; billing_cycle: string }) {
  const amount = Number(sub.amount);
  if (sub.billing_cycle === 'weekly') return (amount * 52) / 12;
  if (sub.billing_cycle === 'bi-weekly') return (amount * 26) / 12;
  if (sub.billing_cycle === 'yearly') return amount / 12;
  return amount;
}

/** Fecha del cobro número `k` contando desde `anchor` (negativo: hacia atrás). */
function step(anchor: Date, cycle: string, k: number) {
  if (cycle === 'weekly') return addWeeks(anchor, k);
  if (cycle === 'bi-weekly') return addWeeks(anchor, 2 * k);
  if (cycle === 'yearly') return addYears(anchor, k);
  return addMonths(anchor, k);
}

/**
 * Cobros de un mes, ordenados por día. Los anteriores a `next_payment_date` ya se hicieron (`done`)
 * y solo salen desde que el pago se dio de alta, para no inventar historia. Los pausados no salen.
 */
export function occurrencesInMonth<T extends ScheduledPayment>(subs: T[], month: Date): Occurrence<T>[] {
  const from = format(startOfMonth(month), 'yyyy-MM-dd');
  const to = format(endOfMonth(month), 'yyyy-MM-dd');
  const result: Occurrence<T>[] = [];

  for (const sub of subs) {
    if (sub.status !== 'active') continue;
    const next = sub.next_payment_date.slice(0, 10);
    const anchor = parseISO(next);
    const since = sub.created_at?.slice(0, 10);
    const at = (k: number) => format(step(anchor, sub.billing_cycle, k), 'yyyy-MM-dd');

    let k = 0;
    while (at(k) >= from) k -= 1;
    while (at(k) < from) k += 1;
    for (; at(k) <= to; k += 1) {
      const date = at(k);
      const done = date < next;
      if (done && (!since || date < since)) continue;
      result.push({ sub, date, done });
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}
