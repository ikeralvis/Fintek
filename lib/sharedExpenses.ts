/**
 * Gastos compartidos y reembolsos.
 *
 *  - Un gasto puede tener `shared_amount`: la parte que paga otra persona. El movimiento conserva
 *    el importe completo (el saldo de la cuenta cuadra con el banco), pero tu gasto real es
 *    `amount - shared_amount`.
 *  - Un ingreso con `reimburses_id` es el reembolso de un gasto compartido: entra en la cuenta
 *    pero no es un ingreso "real", así que no cuenta en estadísticas. Solo cuenta lo que te
 *    devuelvan de más sobre la parte de otros.
 *
 * Funciones puras: las usan Estadísticas, Presupuestos, Inicio y Avisos.
 */

export type SharedFields = {
  shared_amount?: number | string | null;
  reimburses_id?: string | null;
};

type BaseTx = { id: string; type: string; amount: number | string } & SharedFields;

const EPS = 0.005;

export const sharedPart = (t: SharedFields) => Math.max(0, Number(t.shared_amount) || 0);

/** Lo que te cuesta de verdad un gasto: importe menos la parte de otros. */
export function netAmount(t: BaseTx): number {
  const amount = Number(t.amount);
  return t.type === 'expense' ? Math.max(0, amount - sharedPart(t)) : amount;
}

export const isReimbursement = (t: { type: string } & SharedFields) => t.type === 'income' && !!t.reimburses_id;

type AnalysisTx = BaseTx & { category_id?: string | null; transaction_date?: string };

const toCents = (v: number | string) => Math.round(Number(v) * 100);
/** Grupo en el que ingresos y gastos se compensan. Sin categoría o sin fecha no se compensa nada. */
const offsetKey = (t: AnalysisTx) =>
  t.category_id && t.transaction_date ? `${t.category_id}:${t.transaction_date.slice(0, 7)}` : null;

/**
 * Dentro de una categoría y un mes, los ingresos restan de los gastos (p. ej. Bizum enviado y
 * recibido). Lo que se compensa desaparece de ambos lados; solo queda la diferencia.
 */
function offsetByCategory<T extends AnalysisTx>(txs: T[]): T[] {
  const totals = new Map<string, { income: number; expense: number }>();
  for (const t of txs) {
    const key = offsetKey(t);
    if (!key || (t.type !== 'income' && t.type !== 'expense')) continue;
    const sum = totals.get(key) ?? { income: 0, expense: 0 };
    sum[t.type] += toCents(t.amount);
    totals.set(key, sum);
  }

  const left = new Map<string, { income: number; expense: number }>();
  for (const [key, { income, expense }] of totals) {
    const offset = Math.min(income, expense);
    if (offset > 0) left.set(key, { income: offset, expense: offset });
  }
  if (left.size === 0) return txs;

  // Se reparte por fecha para que todas las pantallas reduzcan los mismos movimientos.
  const reduced = new Map<T, number>();
  const byDate = [...txs].sort((a, b) =>
    (a.transaction_date ?? '').localeCompare(b.transaction_date ?? '') || a.id.localeCompare(b.id));
  for (const t of byDate) {
    const key = offsetKey(t);
    const pool = key ? left.get(key) : undefined;
    if (!pool || (t.type !== 'income' && t.type !== 'expense')) continue;
    const cents = toCents(t.amount);
    const used = Math.min(cents, pool[t.type]);
    if (used === 0) continue;
    pool[t.type] -= used;
    reduced.set(t, (cents - used) / 100);
  }

  return txs.flatMap(t => {
    const amount = reduced.get(t);
    if (amount === undefined) return [t];
    return amount > 0 ? [{ ...t, amount }] : [];
  });
}

/**
 * Lo cobrado de más: por cada reembolso, lo que pasa de la parte de otros de su gasto (se llena por
 * orden de fecha). Si el gasto no está entre los movimientos, no se puede saber y no hay sobrante.
 */
function reimbursementSurplus<T extends AnalysisTx>(txs: T[]): Map<T, number> {
  const pending = new Map<string, number>();
  for (const t of txs) if (t.type === 'expense') pending.set(t.id, toCents(sharedPart(t)));

  const surplus = new Map<T, number>();
  const byDate = txs.filter(isReimbursement).sort((a, b) =>
    (a.transaction_date ?? '').localeCompare(b.transaction_date ?? '') || a.id.localeCompare(b.id));
  for (const t of byDate) {
    const left = pending.get(t.reimburses_id!);
    if (left === undefined) continue;
    const cents = toCents(t.amount);
    pending.set(t.reimburses_id!, Math.max(0, left - cents));
    if (cents > left) surplus.set(t, (cents - left) / 100);
  }
  return surplus;
}

/**
 * Movimientos tal y como deben verse en cálculos de gasto/ingreso: de los reembolsos solo queda lo
 * cobrado de más, los gastos compartidos pasan a valer solo tu parte y, en cada categoría y mes, los ingresos compensan
 * los gastos.
 */
export function toAnalysisTransactions<T extends AnalysisTx>(txs: T[]): T[] {
  const surplus = reimbursementSurplus(txs);
  const out: T[] = [];
  for (const t of txs) {
    if (isReimbursement(t)) {
      const extra = surplus.get(t);
      // Lo de más es un ingreso corriente de su categoría.
      if (extra) out.push({ ...t, amount: extra, reimburses_id: null });
      continue;
    }
    if (t.type === 'expense' && sharedPart(t) > 0) {
      const net = netAmount(t);
      if (net <= EPS) continue;
      // La parte de otros ya está descontada: no se vuelve a restar.
      out.push({ ...t, amount: net, shared_amount: 0 });
    } else {
      out.push(t);
    }
  }
  return offsetByCategory(out);
}

/** Estado de los campos de gasto compartido / reembolso en los formularios. */
export type SharedFormState = {
  /** Gasto: activa "pago a medias". */
  shared: boolean;
  /** Gasto: lo que pone la otra persona (texto crudo "300.5"). */
  othersAmount: string;
  /** Ingreso: es el reembolso de un gasto compartido. */
  reimbursement: boolean;
  /** Ingreso: gasto al que reembolsa. */
  reimbursesId: string;
};

export const EMPTY_SHARED: SharedFormState = { shared: false, othersAmount: '', reimbursement: false, reimbursesId: '' };

export function sharedStateFrom(t: SharedFields & { type?: string }): SharedFormState {
  const part = sharedPart(t);
  return {
    shared: t.type === 'expense' && part > 0,
    othersAmount: part > 0 ? String(part) : '',
    reimbursement: t.type === 'income' && !!t.reimburses_id,
    reimbursesId: t.reimburses_id ?? '',
  };
}

/** Mensaje de error si los campos de compartido no son válidos (null = todo bien). */
export function sharedFormError(type: string, amount: number, s: SharedFormState): string | null {
  if (type === 'expense' && s.shared) {
    const others = Number.parseFloat(s.othersAmount) || 0;
    if (others <= 0) return 'Indica cuánto pone la otra persona';
    if (others > amount + EPS) return 'La parte de otros no puede superar el importe';
  }
  if (type === 'income' && s.reimbursement && !s.reimbursesId) return 'Elige a qué gasto corresponde el reembolso';
  return null;
}

/** Columnas a guardar según el tipo (siempre las dos, para limpiar valores al cambiar de tipo). */
export function sharedPayload(type: string, s: SharedFormState) {
  return {
    shared_amount: type === 'expense' && s.shared ? Math.max(0, Number.parseFloat(s.othersAmount) || 0) : 0,
    reimburses_id: type === 'income' && s.reimbursement && s.reimbursesId ? s.reimbursesId : null,
  };
}

export type PendingReimbursement<T> = { expense: T; shared: number; received: number; pending: number };

/** Gastos compartidos a los que todavía les falta cobrar algo. */
export function pendingReimbursements<T extends BaseTx>(txs: T[]): PendingReimbursement<T>[] {
  const received = new Map<string, number>();
  for (const t of txs) {
    if (isReimbursement(t)) received.set(t.reimburses_id!, (received.get(t.reimburses_id!) ?? 0) + Number(t.amount));
  }
  const rows: PendingReimbursement<T>[] = [];
  for (const t of txs) {
    if (t.type !== 'expense') continue;
    const shared = sharedPart(t);
    if (shared <= 0) continue;
    const got = received.get(t.id) ?? 0;
    if (shared - got > EPS) rows.push({ expense: t, shared, received: got, pending: shared - got });
  }
  return rows;
}
