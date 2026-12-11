import { describe, expect, it } from 'vitest';
import { parseAmount, parseDate } from '@/lib/utils/importParsing';

describe('parseAmount', () => {
  it.each([
    ['12.50', 12.5],
    ['12,50', 12.5],
    ['-12.5', -12.5],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1.234', 1234],
    ['1.234.567', 1234567],
    ['0.125', 0.125],
    ['-3,20 €', -3.2],
    ['45,00-', -45],
    ['+7', 7],
  ])('lee %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it('respeta los números de Excel', () => {
    expect(parseAmount(-19.99)).toBe(-19.99);
  });

  it.each(['', 'abc', '12a', '1,2,3.4.5', null, undefined])('no inventa un importe para %s', input => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe('parseDate', () => {
  it.each([
    ['05/03/2026', '2026-03-05'],
    ['5-3-2026', '2026-03-05'],
    ['05.03.26', '2026-03-05'],
    ['2026-03-05', '2026-03-05'],
    ['2026-03-05T23:30:00', '2026-03-05'],
    ['05/03/2026 14:20', '2026-03-05'],
  ])('lee %s', (input, expected) => {
    expect(parseDate(input)).toBe(expected);
  });

  it('lee el número de serie de Excel', () => {
    expect(parseDate(45658)).toBe('2025-01-01');
    expect(parseDate(45658.75)).toBe('2025-01-01');
  });

  it.each(['', 'Hoy', '31/02/2026', '13/13/2026', '5 marzo', 'Total', 12, null])('no inventa una fecha para %s', input => {
    expect(parseDate(input)).toBeNull();
  });
});
