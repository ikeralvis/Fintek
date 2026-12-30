import { describe, expect, it } from 'vitest';
import { spendPace } from '@/lib/homeWidgets';
import type { HomeTx } from '@/lib/homeInsights';

const tx = (transaction_date: string, amount: number, type = 'expense') =>
  ({ id: transaction_date + amount, transaction_date, amount, type, category_id: 'a' }) as unknown as HomeTx;

describe('spendPace', () => {
  it('acumula por día y compara con el mismo día del mes anterior', () => {
    const pace = spendPace(
      [tx('2026-12-01', 10), tx('2026-12-03', 5), tx('2026-12-03', 100, 'income')],
      [tx('2026-11-02', 20), tx('2026-11-20', 40)],
      new Date(2026, 11, 3),
    );
    expect(pace.current).toEqual([10, 10, 15]);
    expect(pace.total).toBe(15);
    expect(pace.previousSameDay).toBe(20);
    expect(pace.previous).toHaveLength(30);
    expect(pace.categories).toEqual([{ categoryId: 'a', amount: 15 }]);
  });

  it('el día 31 compara con el último del mes corto', () => {
    expect(spendPace([], [tx('2026-11-30', 7)], new Date(2026, 11, 31)).previousSameDay).toBe(7);
  });
});
