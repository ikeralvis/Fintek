import { describe, expect, it } from 'vitest';
import { findInternalMoves, type MoveTx } from '@/lib/internalMoves';
import { DEFAULT_PREFERENCES, parsePreferences, suggestCategoryId } from '@/lib/preferences';

const categories = [{ id: 'food', name: 'Alimentación' }, { id: 'car', name: 'Transporte' }];

describe('parsePreferences', () => {
  it('completa lo que falta y descarta lo que no encaja', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    const parsed = parsePreferences({ rules: [{ contains: ' ' }, { contains: 'bp', categoryId: 'car' }], internalMoves: { dayMargin: 99 } });
    expect(parsed.rules).toEqual([{ contains: 'bp', categoryId: 'car' }]);
    expect(parsed.internalMoves.dayMargin).toBe(2);
  });
});

describe('suggestCategoryId', () => {
  const preferences = { ...DEFAULT_PREFERENCES, rules: [{ contains: 'Mercadóna', categoryId: 'car' }] };

  it('la regla propia manda, sin distinguir acentos', () => {
    expect(suggestCategoryId('compra mercadona', categories, preferences)).toBe('car');
    expect(suggestCategoryId('Mercadona', categories, DEFAULT_PREFERENCES)).toBe('food');
  });

  it('no sugiere nada si está desactivado', () => {
    expect(suggestCategoryId('Mercadona', categories, { ...preferences, suggestions: { autoCategory: false } })).toBeUndefined();
  });
});

describe('findInternalMoves con preferencias', () => {
  const txs: MoveTx[] = [
    { id: 'e', type: 'expense', amount: 50, transaction_date: '2026-01-01', account_id: 'a', description: 'Aportación' },
    { id: 'i', type: 'income', amount: 50, transaction_date: '2026-01-04', account_id: 'b' },
  ];
  const rules = DEFAULT_PREFERENCES.internalMoves;

  it('respeta el margen de días', () => {
    expect(findInternalMoves(txs, new Set(), rules).pairs).toHaveLength(0);
    expect(findInternalMoves(txs, new Set(), { ...rules, dayMargin: 3 }).pairs).toHaveLength(1);
  });

  it('ignora las palabras excluidas', () => {
    expect(findInternalMoves(txs, new Set(), { ...rules, excludedWords: ['aportacion'] }).lone).toHaveLength(0);
  });
});
