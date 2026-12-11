import { describe, expect, it } from 'vitest';
import { typeChangeUpdate } from '@/lib/accountType';

const today = '2026-12-11';

describe('typeChangeUpdate', () => {
  it('entre corriente y ahorro solo cambia el tipo', () => {
    expect(typeChangeUpdate({ current_balance: 500, contributed_capital: 0, contributions_checkpoint: null }, 'savings', today))
      .toEqual({ type: 'savings' });
  });

  it('al pasar a inversión el saldo cuenta como aportado desde hoy', () => {
    expect(typeChangeUpdate({ current_balance: 500, contributed_capital: 0, contributions_checkpoint: null }, 'investment', today))
      .toEqual({ type: 'investment', contributed_capital: 500, contributions_checkpoint: today });
  });

  it('respeta el capital que ya estaba apuntado', () => {
    expect(typeChangeUpdate({ current_balance: 500, contributed_capital: 300, contributions_checkpoint: '2026-01-01' }, 'investment', today))
      .toEqual({ type: 'investment', contributions_checkpoint: today });
  });

  it('no toca columnas que no existen en la base de datos', () => {
    expect(typeChangeUpdate({ current_balance: 500 }, 'investment', today)).toEqual({ type: 'investment' });
  });
});
