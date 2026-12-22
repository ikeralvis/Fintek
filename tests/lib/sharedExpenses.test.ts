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
      tx({ id: 'sueldo', type: 'income', amount: 1500, category_id: 'salary' }),
    ];
    const out = toAnalysisTransactions(txs);
    expect(out.map(t => [t.id, t.amount])).toEqual([['ipad', 400], ['sueldo', 1500]]);
  });

  it('las estadísticas del periodo usan el importe neto', () => {
    const txs = [
      tx({ id: 'ipad', type: 'expense', amount: 700, shared_amount: 300 }),
      tx({ id: 'r1', type: 'income', amount: 300, reimburses_id: 'ipad' }),
      tx({ id: 'sueldo', type: 'income', amount: 1500, category_id: 'salary' }),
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

describe('compensación por categoría', () => {
  const amounts = (txs: StatTx[]) => toAnalysisTransactions(txs).map(t => [t.id, t.amount]);

  it('un ingreso resta del gasto de su categoría y mes', () => {
    expect(amounts([
      tx({ id: 'g', type: 'expense', amount: 20, category_id: 'bizum' }),
      tx({ id: 'i', type: 'income', amount: 15.1, category_id: 'bizum' }),
    ])).toEqual([['g', 4.9]]);
  });

  it('si entra más de lo que sale, queda el ingreso sobrante', () => {
    expect(amounts([
      tx({ id: 'g1', type: 'expense', amount: 10 }),
      tx({ id: 'g2', type: 'expense', amount: 10 }),
      tx({ id: 'i', type: 'income', amount: 25 }),
    ])).toEqual([['i', 5]]);
  });

  it('no mezcla categorías, meses ni movimientos sin categoría', () => {
    const txs = [
      tx({ id: 'g', type: 'expense', amount: 20 }),
      tx({ id: 'otro', type: 'income', amount: 20, category_id: 'salary' }),
      tx({ id: 'mes', type: 'income', amount: 20, transaction_date: '2026-10-31' }),
      tx({ id: 'sin1', type: 'expense', amount: 5, category_id: null }),
      tx({ id: 'sin2', type: 'income', amount: 5, category_id: null }),
    ];
    expect(toAnalysisTransactions(txs)).toEqual(txs);
  });

  it('aplicarlo dos veces no cambia el resultado', () => {
    const once = toAnalysisTransactions([
      tx({ id: 'g', type: 'expense', amount: 100, shared_amount: 40 }),
      tx({ id: 'i', type: 'income', amount: 10 }),
    ]);
    expect(once.map(t => t.amount)).toEqual([50]);
    expect(toAnalysisTransactions(once)).toEqual(once);
  });
});

describe('devoluciones y reembolsos en la misma categoría', () => {
  it('una devolución resta del gasto; el reembolso de un compartido no se resta otra vez', () => {
    const out = toAnalysisTransactions([
      tx({ id: 'ropa', type: 'expense', amount: 50 }),
      tx({ id: 'devolucion', type: 'income', amount: 20 }),
      tx({ id: 'cena', type: 'expense', amount: 40, shared_amount: 20 }),
      tx({ id: 'reembolso', type: 'income', amount: 20, reimburses_id: 'cena' }),
    ]);
    expect(out.reduce((a, t) => a + Number(t.amount), 0)).toBe(50); // 30 de ropa + 20 de la cena
    expect(out.every(t => t.type === 'expense')).toBe(true);
  });
});

describe('reembolso con dinero de más', () => {
  const run = (...txs: StatTx[]) => toAnalysisTransactions(txs).map(t => [t.id, t.amount]);
  const compra = tx({ id: 'compra', type: 'expense', amount: 12.7, shared_amount: 12.7 });
  const bizum = tx({ id: 'bizum', type: 'expense', amount: 7.5, category_id: 'bizum' });

  it('solo el sobrante cuenta como ingreso y compensa su categoría', () => {
    const reembolso = tx({ id: 'r', type: 'income', amount: 13, category_id: 'bizum', reimburses_id: 'compra' });
    expect(run(compra, reembolso, bizum)).toEqual([['bizum', 7.2]]);
  });

  it('con varios pagos, sobra únicamente lo que pasa del total', () => {
    const r1 = tx({ id: 'r1', type: 'income', amount: 10, reimburses_id: 'compra' });
    const r2 = tx({ id: 'r2', type: 'income', amount: 5, reimburses_id: 'compra', transaction_date: '2026-11-11' });
    expect(run(compra, r2, r1)).toEqual([['r2', 2.3]]);
  });
});
