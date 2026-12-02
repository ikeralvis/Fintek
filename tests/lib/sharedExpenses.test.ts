import { describe, expect, it } from 'vitest';
import {
  netAmount,
  pendingReimbursements,
  sharedFormError,
  sharedPayload,
  toAnalysisTransactions,
  EMPTY_SHARED,
} from '@/lib/sharedExpenses';
import { computePeriodStats, type StatTx } from '@/lib/statistics';

const tx = (o: Partial<StatTx> & { id: string; type: StatTx['type']; amount: number }): StatTx => ({
  transaction_date: '2026-11-10',
  category_id: 'gifts',
  ...o,
});

describe('gastos compartidos', () => {
  it('el gasto cuenta solo tu parte', () => {
    expect(netAmount({ id: 'a', type: 'expense', amount: 700, shared_amount: 300 })).toBe(400);
    expect(netAmount({ id: 'a', type: 'expense', amount: 700 })).toBe(700);
  });

  it('los reembolsos no cuentan como ingreso y los gastos totalmente pagados por otros desaparecen', () => {
    const txs = [
      tx({ id: 'ipad', type: 'expense', amount: 700, shared_amount: 300 }),
      tx({ id: 'vuelo', type: 'expense', amount: 945, shared_amount: 945 }),
      tx({ id: 'r1', type: 'income', amount: 300, reimburses_id: 'ipad' }),
      tx({ id: 'sueldo', type: 'income', amount: 1500 }),
    ];
    const out = toAnalysisTransactions(txs);
    expect(out.map(t => [t.id, t.amount])).toEqual([['ipad', 400], ['sueldo', 1500]]);
  });

  it('las estadísticas del periodo usan el importe neto', () => {
    const txs = [
      tx({ id: 'ipad', type: 'expense', amount: 700, shared_amount: 300 }),
      tx({ id: 'r1', type: 'income', amount: 300, reimburses_id: 'ipad' }),
      tx({ id: 'sueldo', type: 'income', amount: 1500 }),
    ];
    const stats = computePeriodStats(toAnalysisTransactions(txs), [], 'month', new Date('2026-11-15'));
    expect(stats.expense).toBe(400);
    expect(stats.income).toBe(1500);
  });

  it('lista lo pendiente de cobro y se cierra al recibir el reembolso', () => {
    const base = [tx({ id: 'ipad', type: 'expense', amount: 700, shared_amount: 300, description: 'iPad' })];
    expect(pendingReimbursements(base)[0].pending).toBe(300);

    const partial = [...base, tx({ id: 'r1', type: 'income', amount: 100, reimburses_id: 'ipad' })];
    expect(pendingReimbursements(partial)[0].pending).toBe(200);

    const done = [...partial, tx({ id: 'r2', type: 'income', amount: 200, reimburses_id: 'ipad' })];
    expect(pendingReimbursements(done)).toHaveLength(0);
  });

  it('cobrar de más (950 por un vuelo de 945) también cierra la deuda', () => {
    const txs = [
      tx({ id: 'vuelo', type: 'expense', amount: 945, shared_amount: 945 }),
      tx({ id: 'r', type: 'income', amount: 950, reimburses_id: 'vuelo' }),
    ];
    expect(pendingReimbursements(txs)).toHaveLength(0);
  });

  it('valida el formulario y construye lo que se guarda', () => {
    const shared = { ...EMPTY_SHARED, shared: true, othersAmount: '300' };
    expect(sharedFormError('expense', 700, shared)).toBeNull();
    expect(sharedFormError('expense', 700, { ...shared, othersAmount: '' })).toMatch(/otra persona/);
    expect(sharedFormError('expense', 200, shared)).toMatch(/superar/);
    expect(sharedFormError('income', 300, { ...EMPTY_SHARED, reimbursement: true })).toMatch(/reembolso/);

    expect(sharedPayload('expense', shared)).toEqual({ shared_amount: 300, reimburses_id: null });
    expect(sharedPayload('income', { ...EMPTY_SHARED, reimbursement: true, reimbursesId: 'x' }))
      .toEqual({ shared_amount: 0, reimburses_id: 'x' });
    // Al cambiar de tipo no se arrastran valores del otro.
    expect(sharedPayload('income', shared)).toEqual({ shared_amount: 0, reimburses_id: null });
  });
});
