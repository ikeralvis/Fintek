import { describe, expect, it } from 'vitest';
import { balanceAt, groupOf, monthlyNetWorth, yearChanges, type NwAccount, type NwData } from '@/lib/netWorth';

const checking: NwAccount = { id: 'c', name: 'Nómina', type: 'checking', current_balance: 1500 };
const savings: NwAccount = { id: 's', name: 'Remunerada', type: 'savings', current_balance: 3000 };
const fund: NwAccount = { id: 'i', name: 'Fondo', type: 'investment', current_balance: 2300 };

const data: NwData = {
  transactions: [
    { account_id: 'c', type: 'income', amount: 2000, transaction_date: '2026-02-01' },
    { account_id: 'c', type: 'expense', amount: 500, transaction_date: '2026-03-10' },
    { account_id: 'c', related_account_id: 's', type: 'transfer', amount: 1000, transaction_date: '2026-04-05' },
    { account_id: 'c', related_account_id: 'i', type: 'transfer', amount: 200, transaction_date: '2026-06-01' },
  ],
  snapshots: [
    { id: '1', account_id: 'i', value: 1800, snapshot_date: '2025-12-30' },
    { id: '2', account_id: 'i', value: 2300, snapshot_date: '2026-07-01' },
  ],
  contributions: [
    { id: 'a', account_id: 'i', amount: 200, contribution_date: '2026-06-01', status: 'invested', invested_date: '2026-06-03' },
  ],
};

describe('groupOf', () => {
  it('separa corriente, ahorro e inversión', () => {
    expect(['checking', 'wallet', undefined, 'savings', 'investment'].map(groupOf))
      .toEqual(['cash', 'cash', 'cash', 'savings', 'investment']);
  });
});

describe('balanceAt', () => {
  it('deshace ingresos, gastos y transferencias', () => {
    expect(balanceAt(checking, data, '2025-12-31')).toBe(1200);
    expect(balanceAt(savings, data, '2025-12-31')).toBe(2000);
    expect(balanceAt(checking, data, '2026-02-28')).toBe(3200);
  });

  it('en inversión usa el valor apuntado más lo aportado después', () => {
    expect(balanceAt(fund, data, '2025-12-31')).toBe(1800);
    expect(balanceAt(fund, data, '2026-06-15')).toBe(2000);
    expect(balanceAt(fund, data, '2026-07-31')).toBe(2300);
  });

  it('antes del primer valor apuntado descuenta lo aportado entre medias', () => {
    const late = { ...data, snapshots: [data.snapshots[1]] };
    expect(balanceAt(fund, late, '2025-12-31')).toBe(2100);
  });
});

describe('yearChanges', () => {
  it('compara 1 de enero con hoy y separa lo aportado', () => {
    const [c, , i] = yearChanges([checking, savings, fund], data, 2026);
    expect(c).toMatchObject({ start: 1200, now: 1500, change: 300, contributed: null });
    expect(i).toMatchObject({ start: 1800, change: 500, contributed: 200, estimatedUntil: null });
  });
});

describe('monthlyNetWorth', () => {
  it('va del cierre del año anterior a hoy', () => {
    const points = monthlyNetWorth([checking, savings, fund], data, new Date(2026, 2, 15));
    expect(points.map(p => p.date)).toEqual(['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-15']);
    expect(points[0]).toMatchObject({ cash: 1200, savings: 2000, investment: 1800, total: 5000 });
    expect(points.at(-1)).toMatchObject({ total: 6800 });
  });
});
