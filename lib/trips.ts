/** Viajes: fechas, gasto y agrupaciones. Funciones puras (sin Supabase ni React). */
import { addDays, differenceInCalendarDays, format, getDaysInMonth, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { toAnalysisTransactions } from '@/lib/sharedExpenses';

export type Trip = {
  id: string;
  name: string;
  country_code: string | null;
  start_date: string;
  end_date: string;
};

export type TripTx = {
  id: string;
  type: string;
  amount: number | string;
  transaction_date: string;
  description?: string | null;
  category_id?: string | null;
  account_id?: string | null;
  shared_amount?: number | string | null;
  reimburses_id?: string | null;
};

/** transaction_id → trip_id */
export type TripLinks = Map<string, string>;

const round = (n: number) => Math.round(n * 100) / 100;
const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export const tripDays = (t: Pick<Trip, 'start_date' | 'end_date'>) =>
  differenceInCalendarDays(parseISO(t.end_date), parseISO(t.start_date)) + 1;

export type TripStatus = 'upcoming' | 'ongoing' | 'past';

export function tripStatus(t: Pick<Trip, 'start_date' | 'end_date'>, today: string): TripStatus {
  if (t.start_date > today) return 'upcoming';
  return t.end_date < today ? 'past' : 'ongoing';
}

/** "14–16 mar 2026", "28 mar – 2 abr 2026", "30 dic 2025 – 2 ene 2026". */
export function tripDateRange(t: Pick<Trip, 'start_date' | 'end_date'>): string {
  const a = parseISO(t.start_date);
  const b = parseISO(t.end_date);
  const f = (d: Date, pattern: string) => format(d, pattern, { locale: es });
  if (t.start_date === t.end_date) return f(a, 'd MMM yyyy');
  if (t.start_date.slice(0, 7) === t.end_date.slice(0, 7)) return `${f(a, 'd')}–${f(b, 'd MMM yyyy')}`;
  if (t.start_date.slice(0, 4) === t.end_date.slice(0, 4)) return `${f(a, 'd MMM')} – ${f(b, 'd MMM yyyy')}`;
  return `${f(a, 'd MMM yyyy')} – ${f(b, 'd MMM yyyy')}`;
}

export type TripSpend = {
  /** Lo que te ha costado: gastos (tu parte) menos ingresos vinculados que no compensan nada. */
  total: number;
  expenses: number;
  incomes: number;
  /** Importe que cuenta cada movimiento (0 = compensado o es un reembolso). */
  counted: Map<string, number>;
  byCategory: { categoryId: string | null; amount: number }[];
};

export function tripSpend(txs: TripTx[]): TripSpend {
  const analysis = toAnalysisTransactions(txs.filter(t => t.type !== 'transfer'));
  const counted = new Map<string, number>(txs.map(t => [t.id, 0]));
  const categories = new Map<string | null, number>();
  let expenses = 0;
  let incomes = 0;
  for (const t of analysis) {
    const amount = Number(t.amount);
    counted.set(t.id, amount);
    if (t.type === 'expense') {
      expenses += amount;
      const key = t.category_id ?? null;
      categories.set(key, (categories.get(key) ?? 0) + amount);
    } else if (t.type === 'income') {
      incomes += amount;
    }
  }
  return {
    total: round(expenses - incomes),
    expenses: round(expenses),
    incomes: round(incomes),
    counted,
    byCategory: [...categories]
      .map(([categoryId, amount]) => ({ categoryId, amount: round(amount) }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export function linkedTransactions<T extends TripTx>(tripId: string, links: TripLinks, txs: T[]): T[] {
  return txs.filter(t => links.get(t.id) === tripId);
}

/** Gastos hechos durante el viaje que aún no están en ninguno: la propuesta inicial. */
export function suggestedIds(trip: Trip, links: TripLinks, txs: TripTx[]): string[] {
  return txs
    .filter(t => t.type === 'expense' && !links.has(t.id)
      && t.transaction_date >= trip.start_date && t.transaction_date <= trip.end_date)
    .map(t => t.id);
}

export type DayGroup<T> = {
  date: string;
  /** "Día 2" durante el viaje; null antes o después. */
  day: number | null;
  total: number;
  items: T[];
};

export type Diary<T> = { before: DayGroup<T>[]; during: DayGroup<T>[]; after: DayGroup<T>[] };

/** El viaje como una agenda: cada día del viaje (también los vacíos ya pasados) y lo pagado fuera. */
export function tripDiary<T extends TripTx>(trip: Trip, txs: T[], counted: Map<string, number>, today: string): Diary<T> {
  const byDate = new Map<string, T[]>();
  for (const t of txs) byDate.set(t.transaction_date, [...(byDate.get(t.transaction_date) ?? []), t]);

  const group = (date: string, day: number | null): DayGroup<T> => {
    const items = byDate.get(date) ?? [];
    const total = items.reduce((a, t) => a + (t.type === 'income' ? -1 : 1) * (counted.get(t.id) ?? 0), 0);
    return { date, day, total: round(total), items };
  };
  const outside = (test: (d: string) => boolean) => [...byDate.keys()].filter(test).sort().map(d => group(d, null));

  const during: DayGroup<T>[] = [];
  const start = parseISO(trip.start_date);
  for (let i = 0; i < tripDays(trip); i++) {
    const date = iso(addDays(start, i));
    if (date > today && !byDate.has(date)) continue;
    during.push(group(date, i + 1));
  }
  return { before: outside(d => d < trip.start_date), during, after: outside(d => d > trip.end_date) };
}

export type TripSummary = Trip & { days: number; spend: TripSpend };

export function summarize(trips: Trip[], links: TripLinks, txs: TripTx[]): TripSummary[] {
  const byTrip = new Map<string, TripTx[]>();
  for (const t of txs) {
    const id = links.get(t.id);
    if (id) byTrip.set(id, [...(byTrip.get(id) ?? []), t]);
  }
  return trips
    .map(t => ({ ...t, days: tripDays(t), spend: tripSpend(byTrip.get(t.id) ?? []) }))
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
}

export type Group<T> = { key: string; items: T[]; total: number; days: number };

export function groupTrips(trips: TripSummary[], by: 'year' | 'country'): Group<TripSummary>[] {
  const groups = new Map<string, TripSummary[]>();
  for (const t of trips) {
    const key = by === 'year' ? t.start_date.slice(0, 4) : t.country_code ?? '';
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const out = [...groups].map(([key, items]) => ({
    key,
    items,
    total: round(items.reduce((a, t) => a + t.spend.total, 0)),
    days: items.reduce((a, t) => a + t.days, 0),
  }));
  return out.sort((a, b) => (by === 'year' ? b.key.localeCompare(a.key) : b.total - a.total || b.items.length - a.items.length));
}

/** Todas las fechas de `year` con viaje, con el id del viaje que las ocupa. */
export function tripDates(trips: Trip[], year: number): Map<string, string> {
  const out = new Map<string, string>();
  for (const t of trips) {
    const start = parseISO(t.start_date);
    for (let i = 0; i < tripDays(t); i++) {
      const date = iso(addDays(start, i));
      if (date.startsWith(`${year}-`)) out.set(date, t.id);
    }
  }
  return out;
}

/** Huecos (lunes primero) y días de un mes, para pintar su rejilla. */
export function monthGrid(year: number, month: number): { blanks: number; dates: string[] } {
  const first = new Date(year, month, 1);
  return {
    blanks: (first.getDay() + 6) % 7,
    dates: Array.from({ length: getDaysInMonth(first) }, (_, i) => iso(new Date(year, month, i + 1))),
  };
}
