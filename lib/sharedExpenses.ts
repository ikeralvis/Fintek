/**
 * Gastos compartidos y reembolsos.
 *
 *  - Un gasto puede tener `shared_amount`: la parte que paga otra persona. El movimiento conserva
 *    el importe completo (el saldo de la cuenta cuadra con el banco), pero tu gasto real es
 *    `amount - shared_amount`.
 *  - Un ingreso con `reimburses_id` es el reembolso de un gasto compartido: entra en la cuenta
 *    pero no es un ingreso "real", así que no cuenta en estadísticas.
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

/**
 * Movimientos tal y como deben verse en cálculos de gasto/ingreso: los reembolsos desaparecen y
 * los gastos compartidos pasan a valer solo tu parte (los que quedan en 0 se quitan).
 */
export function toAnalysisTransactions<T extends BaseTx>(txs: T[]): T[] {
  const out: T[] = [];
  for (const t of txs) {
    if (isReimbursement(t)) continue;
    if (t.type === 'expense' && sharedPart(t) > 0) {
      const net = netAmount(t);
      if (net <= EPS) continue;
      out.push({ ...t, amount: net });
    } else {
      out.push(t);
    }
  }
  return out;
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
