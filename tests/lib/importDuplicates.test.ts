import { describe, expect, it } from 'vitest';
import { findDuplicates, similarText, type Movement } from '@/lib/utils/importDuplicates';
import { todayInSpain, todayLocal } from '@/lib/utils/localDate';

const m = (date: string, amount: number, description: string, direction: 'in' | 'out' = 'out'): Movement =>
  ({ date, amount, description, direction });

const levels = (rows: Movement[], existing: Movement[]) => findDuplicates(rows, existing).map(d => d?.level ?? null);

describe('similarText', () => {
  it('ignora mayúsculas, acentos y palabras genéricas', () => {
    expect(similarText('COMPRA TARJ. MERCADONA BILBAO', 'Mercadona')).toBe(true);
    expect(similarText('Cafetería Iruña', 'CAFETERIA IRUNA')).toBe(true);
    expect(similarText('Compra Bilbao', 'Compra Bilbao Zara')).toBe(false);
  });
});

describe('findDuplicates', () => {
  it('mismo día, importe y comercio: duplicado seguro', () => {
    expect(levels([m('2026-03-05', 12.5, 'COMPRA MERCADONA 0231')], [m('2026-03-05', 12.5, 'Mercadona')])).toEqual(['exact']);
  });

  it('apuntado a mano con otro texto o un par de días antes: posible', () => {
    const existing = [m('2026-03-05', 2.1, 'Café'), m('2026-03-01', 30, 'Zara')];
    expect(levels([m('2026-03-05', 2.1, 'TABERNA IRUNA'), m('2026-03-03', 30, 'ZARA GRAN VIA')], existing))
      .toEqual(['possible', 'possible']);
  });

  it('no avisa si cambian el importe, el sentido, o fecha y texto a la vez', () => {
    const existing = [m('2026-03-05', 10, 'Cine')];
    expect(levels([
      m('2026-03-05', 10.5, 'Cine'),
      m('2026-03-05', 10, 'Cine', 'in'),
      m('2026-03-08', 10, 'Farmacia'),
      m('2026-03-12', 10, 'Cine'),
    ], existing)).toEqual([null, null, null, null]);
  });

  it('cada movimiento apuntado cubre una sola fila', () => {
    const rows = [m('2026-03-05', 1.8, 'Cafe'), m('2026-03-05', 1.8, 'Cafe')];
    expect(levels(rows, [m('2026-03-05', 1.8, 'Cafe')])).toEqual(['exact', null]);
  });

  it('prefiere la fila del mismo día', () => {
    const rows = [m('2026-03-04', 0.5, 'Ahorra las vueltas'), m('2026-03-05', 0.5, 'Ahorra las vueltas')];
    expect(levels(rows, [m('2026-03-05', 0.5, 'Ahorra las vueltas')])).toEqual([null, 'exact']);
  });
});

describe('fecha de hoy', () => {
  it('usa el día local, no el de UTC', () => {
    // 00:30 del 6 de marzo según el reloj del dispositivo.
    expect(todayLocal(new Date(2026, 2, 6, 0, 30))).toBe('2026-03-06');
  });

  it('en el servidor usa el día de España', () => {
    expect(todayInSpain(new Date('2026-03-05T23:30:00Z'))).toBe('2026-03-06');
    expect(todayInSpain(new Date('2026-07-05T22:30:00Z'))).toBe('2026-07-06');
  });
});
