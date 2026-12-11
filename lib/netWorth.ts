/**
 * Patrimonio por tipo y su evolución en el año. Funciones puras (sin Supabase ni React).
 *
 * El saldo en una fecha pasada no se guarda en ningún sitio, así que se reconstruye:
 * - Corriente y ahorro: saldo actual deshaciendo los movimientos posteriores a esa fecha.
 * - Inversión: último valor apuntado hasta esa fecha (más lo pendiente de invertir) y lo
 *   aportado desde entonces. Antes del primer valor apuntado, ese valor menos lo aportado entre
 *   medias. Sin ningún valor apuntado se trata como una cuenta normal.
 */
import { endOfMonth, format, parseISO, subDays } from 'date-fns';
import { pendingAt, type InvContribution, type InvSnapshot } from '@/lib/investments';

export type GroupKey = 'cash' | 'savings' | 'investment';

export const GROUPS: { key: GroupKey; label: string }[] = [
  { key: 'cash', label: 'Corriente' },
  { key: 'savings', label: 'Ahorro y remuneradas' },
  { key: 'investment', label: 'Inversión' },
];

export function groupOf(type?: string | null): GroupKey {
  if (type === 'savings') return 'savings';
  if (type === 'investment' || type === 'investment_fund' || type === 'cryptocurrency') return 'investment';
  return 'cash';
}

export type NwAccount = { id: string; name: string; type?: string | null; current_balance: number };

export type NwTx = {
  account_id: string;
  related_account_id?: string | null;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  transaction_date: string;
};

export type NwData = {
  /** Como mínimo, todos los movimientos desde el 1 de enero del año que se mira. */
  transactions: NwTx[];
  snapshots: InvSnapshot[];
  contributions: InvContribution[];
};

const round = (n: number) => Math.round(n * 100) / 100;

/** Cuánto cambiaron el saldo de la cuenta los movimientos con fecha en (after, upTo]. */
function netMovements(transactions: NwTx[], accountId: string, after: string, upTo = '9999-12-31'): number {
  let net = 0;
  for (const t of transactions) {
    if (t.transaction_date <= after || t.transaction_date > upTo) continue;
    const amount = Number(t.amount);
    if (t.account_id === accountId) net += t.type === 'income' ? amount : -amount;
    if (t.type === 'transfer' && t.related_account_id === accountId) net += amount;
  }
  return net;
}

const contributed = (contributions: InvContribution[], accountId: string, after: string, upTo = '9999-12-31') =>
  contributions
    .filter(c => c.account_id === accountId && c.contribution_date > after && c.contribution_date <= upTo)
    .reduce((a, c) => a + Number(c.amount), 0);

const snapshotsOf = (snapshots: InvSnapshot[], accountId: string) =>
  snapshots.filter(s => s.account_id === accountId).sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));

/** Saldo de la cuenta al terminar el día `date`. */
export function balanceAt(account: NwAccount, data: NwData, date: string): number {
  const snaps = groupOf(account.type) === 'investment' ? snapshotsOf(data.snapshots, account.id) : [];
  if (snaps.length === 0) {
    return round(Number(account.current_balance) - netMovements(data.transactions, account.id, date));
  }
  const last = snaps.filter(s => s.snapshot_date <= date).at(-1);
  if (last) {
    // Lo pendiente a la fecha del registro sigue dentro del saldo hasta que se apunte otro valor.
    return round(
      Number(last.value)
      + pendingAt(data.contributions, account.id, last.snapshot_date)
      + contributed(data.contributions, account.id, last.snapshot_date, date),
    );
  }
  const first = snaps[0];
  const between = contributed(data.contributions, account.id, date, first.snapshot_date);
  return round(Math.max(0, Number(first.value) + pendingAt(data.contributions, account.id, first.snapshot_date) - between));
}

export type AccountChange = {
  id: string;
  name: string;
  group: GroupKey;
  start: number;
  now: number;
  change: number;
  /** Solo inversión con valores apuntados: parte del cambio que es dinero metido (o sacado). */
  contributed: number | null;
  /** Primer valor apuntado, si es posterior al 1 de enero (antes de él, el inicio es estimado). */
  estimatedUntil: string | null;
};

export function yearChanges(accounts: NwAccount[], data: NwData, year: number): AccountChange[] {
  const startDate = `${year - 1}-12-31`;
  return accounts.map(acc => {
    const group = groupOf(acc.type);
    const snaps = group === 'investment' ? snapshotsOf(data.snapshots, acc.id) : [];
    const start = balanceAt(acc, data, startDate);
    const now = Number(acc.current_balance);
    return {
      id: acc.id,
      name: acc.name,
      group,
      start,
      now,
      change: round(now - start),
      contributed: snaps.length ? round(contributed(data.contributions, acc.id, startDate)) : null,
      estimatedUntil: snaps.length && snaps[0].snapshot_date > `${year}-01-01` ? snaps[0].snapshot_date : null,
    };
  });
}

export type NwPoint = { date: string; total: number } & Record<GroupKey, number>;

/** Patrimonio a 1 de enero (cierre del año anterior), a fin de cada mes pasado y hoy. */
export function monthlyNetWorth(accounts: NwAccount[], data: NwData, today: Date): NwPoint[] {
  const year = today.getFullYear();
  const todayStr = format(today, 'yyyy-MM-dd');
  const dates = [format(subDays(parseISO(`${year}-01-01`), 1), 'yyyy-MM-dd')];
  for (let m = 0; m < today.getMonth(); m++) dates.push(format(endOfMonth(new Date(year, m, 1)), 'yyyy-MM-dd'));
  dates.push(todayStr);

  return dates.map(date => {
    const point: NwPoint = { date, total: 0, cash: 0, savings: 0, investment: 0 };
    for (const acc of accounts) {
      // Hoy manda el saldo real de la cuenta (el mismo que se ve en Cuentas).
      const value = date === todayStr ? Number(acc.current_balance) : balanceAt(acc, data, date);
      const group = groupOf(acc.type);
      point[group] = round(point[group] + value);
      point.total = round(point.total + value);
    }
    return point;
  });
}
