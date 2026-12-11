/** Tipos de cuenta que se pueden elegir y qué hay que guardar al cambiar de uno a otro. */

export const ACCOUNT_TYPES = [
  { value: 'checking', label: 'Corriente', description: 'El dinero del día a día' },
  { value: 'savings', label: 'Ahorro', description: 'Ahorro o cuenta remunerada' },
  { value: 'investment', label: 'Inversión', description: 'Fondos, acciones, cripto…' },
];

type Current = {
  current_balance: number;
  /** Estas dos solo existen si se aplicó el SQL de inversiones. */
  contributed_capital?: number | null;
  contributions_checkpoint?: string | null;
};

/**
 * Al pasar a inversión, lo que ya hay cuenta como aportado (si no, todo el saldo saldría como
 * ganancia) y las transferencias anteriores a hoy no vuelven a sumarse encima. Si la cuenta ya
 * tenía capital apuntado de antes, se respeta.
 */
export function typeChangeUpdate(account: Current, type: string, today: string) {
  const update: { type: string; contributed_capital?: number; contributions_checkpoint?: string } = { type };
  if (type !== 'investment') return update;
  if (account.contributed_capital !== undefined && !Number(account.contributed_capital)) {
    update.contributed_capital = Math.max(0, Number(account.current_balance));
  }
  if (account.contributions_checkpoint !== undefined) update.contributions_checkpoint = today;
  return update;
}
