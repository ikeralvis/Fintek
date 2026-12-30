import { describe, expect, it } from 'vitest';
import { occurrencesInMonth, toMonthly } from '@/lib/paymentSchedule';

const sub = (billing_cycle: string, next_payment_date: string, extra = {}) =>
  ({ id: billing_cycle, amount: 12, billing_cycle, next_payment_date, status: 'active', ...extra });

const days = (list: ReturnType<typeof occurrencesInMonth>) => list.map(o => [o.date, o.done]);

describe('occurrencesInMonth', () => {
  it('semanal: todos los del mes, marcando los ya cobrados', () => {
    const list = occurrencesInMonth([sub('weekly', '2026-12-15', { created_at: '2026-01-01' })], new Date(2026, 11, 1));
    expect(days(list)).toEqual([['2026-12-01', true], ['2026-12-08', true], ['2026-12-15', false], ['2026-12-22', false], ['2026-12-29', false]]);
  });

  it('no inventa cobros anteriores al alta', () => {
    const list = occurrencesInMonth([sub('weekly', '2026-12-22', { created_at: '2026-12-20T10:00:00Z' })], new Date(2026, 11, 1));
    expect(days(list)).toEqual([['2026-12-22', false], ['2026-12-29', false]]);
  });

  it('mensual del día 31 se ajusta a meses cortos sin perder el día', () => {
    const list = [sub('monthly', '2027-01-31')];
    expect(days(occurrencesInMonth(list, new Date(2027, 1, 1)))).toEqual([['2027-02-28', false]]);
    expect(days(occurrencesInMonth(list, new Date(2027, 2, 1)))).toEqual([['2027-03-31', false]]);
  });

  it('anual solo en su mes, y los pausados nunca', () => {
    expect(occurrencesInMonth([sub('yearly', '2027-03-10')], new Date(2027, 1, 1))).toEqual([]);
    expect(occurrencesInMonth([sub('yearly', '2027-03-10')], new Date(2028, 2, 1))).toHaveLength(1);
    expect(occurrencesInMonth([sub('monthly', '2027-03-10', { status: 'paused' })], new Date(2027, 2, 1))).toEqual([]);
  });
});

describe('toMonthly', () => {
  it('reparte cada frecuencia por mes', () => {
    expect(toMonthly({ amount: 120, billing_cycle: 'yearly' })).toBe(10);
    expect(toMonthly({ amount: 12, billing_cycle: 'weekly' })).toBe(52);
    expect(toMonthly({ amount: 12, billing_cycle: 'monthly' })).toBe(12);
  });
});
