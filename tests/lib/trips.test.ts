import { describe, expect, it } from 'vitest';
import { countryName, searchCountries } from '@/lib/countries';
import {
  groupTrips, monthGrid, suggestedIds, summarize, tripDateRange, tripDates, tripDays, tripDiary, tripSpend,
  type Trip, type TripTx,
} from '@/lib/trips';

const paris: Trip = { id: 'p', name: 'París', country_code: 'FR', start_date: '2026-03-14', end_date: '2026-03-16' };
const bordeaux: Trip = { id: 'b', name: 'Burdeos', country_code: 'FR', start_date: '2025-12-30', end_date: '2026-01-02' };

const tx = (id: string, date: string, amount: number, extra: Partial<TripTx> = {}): TripTx =>
  ({ id, type: 'expense', amount, transaction_date: date, category_id: 'food', ...extra });

describe('países', () => {
  it('da el nombre en español y busca sin acentos', () => {
    expect(countryName('FR')).toBe('Francia');
    expect(countryName(null)).toBe('Sin país');
    expect(searchCountries('peru')[0].code).toBe('PE');
    expect(searchCountries('espa')[0].code).toBe('ES');
  });
});

describe('fechas', () => {
  it('cuenta los días incluyendo ida y vuelta, también cambiando de año', () => {
    expect(tripDays(paris)).toBe(3);
    expect(tripDays(bordeaux)).toBe(4);
  });

  it('escribe el rango sin repetir lo que coincide', () => {
    expect(tripDateRange(paris)).toBe('14–16 mar 2026');
    expect(tripDateRange(bordeaux)).toBe('30 dic 2025 – 2 ene 2026');
  });

  it('marca solo los días del año pedido', () => {
    expect([...tripDates([bordeaux], 2026).keys()]).toEqual(['2026-01-01', '2026-01-02']);
  });

  it('empieza la semana en lunes', () => {
    expect(monthGrid(2026, 2)).toMatchObject({ blanks: 6 }); // 1 de marzo de 2026 es domingo
    expect(monthGrid(2026, 1).dates).toHaveLength(28);
  });
});

describe('gasto del viaje', () => {
  it('cuenta tu parte y no suma el reembolso', () => {
    const spend = tripSpend([
      tx('hotel', '2026-03-14', 200, { shared_amount: 100, category_id: 'hotel' }),
      tx('bizum', '2026-03-20', 100, { type: 'income', reimburses_id: 'hotel', category_id: null }),
      tx('cena', '2026-03-15', 40),
    ]);
    expect(spend.total).toBe(140);
    expect(spend.incomes).toBe(0);
    expect(spend.counted.get('bizum')).toBe(0);
    expect(spend.byCategory).toEqual([{ categoryId: 'hotel', amount: 100 }, { categoryId: 'food', amount: 40 }]);
  });

  it('resta los ingresos vinculados y ninguna transferencia', () => {
    const spend = tripSpend([
      tx('cena', '2026-03-15', 90),
      tx('devuelto', '2026-03-16', 30, { type: 'income', category_id: null }),
      tx('mover', '2026-03-15', 500, { type: 'transfer' }),
    ]);
    expect(spend).toMatchObject({ total: 60, expenses: 90, incomes: 30 });
  });

  it('propone los gastos libres de esas fechas', () => {
    const txs = [
      tx('dentro', '2026-03-14', 1),
      tx('antes', '2026-03-13', 1),
      tx('otro', '2026-03-15', 1),
      tx('ingreso', '2026-03-15', 1, { type: 'income' }),
    ];
    expect(suggestedIds(paris, new Map([['otro', 'b']]), txs)).toEqual(['dentro']);
  });

  it('ordena la agenda en antes, días y después', () => {
    const txs = [tx('vuelo', '2026-02-01', 60), tx('cena', '2026-03-15', 40)];
    const diary = tripDiary(paris, txs, tripSpend(txs).counted, '2026-12-30');
    expect(diary.before.map(g => g.date)).toEqual(['2026-02-01']);
    expect(diary.during.map(g => [g.day, g.total])).toEqual([[1, 0], [2, 40], [3, 0]]);
    expect(diary.after).toEqual([]);
  });

  it('no enseña como vacíos los días que aún no han llegado', () => {
    expect(tripDiary(paris, [], new Map(), '2026-03-14').during).toHaveLength(1);
  });
});

describe('agrupar', () => {
  const summaries = summarize(
    [bordeaux, paris],
    new Map([['a', 'p'], ['c', 'b']]),
    [tx('a', '2026-03-14', 50), tx('c', '2025-12-30', 25), tx('suelto', '2026-03-14', 999)],
  );

  it('suma por país', () => {
    expect(groupTrips(summaries, 'country')).toMatchObject([{ key: 'FR', total: 75, days: 7 }]);
  });

  it('agrupa por el año de salida, del más reciente al más antiguo', () => {
    expect(groupTrips(summaries, 'year').map(g => g.key)).toEqual(['2026', '2025']);
  });
});
