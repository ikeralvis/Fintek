import { describe, expect, it } from 'vitest';
import { normalizeTypedDecimal } from '@/components/ui/numeric-input';

describe('normalizeTypedDecimal', () => {
  it('un punto tecleado se convierte en coma decimal', () => {
    // Se mostraba "12" y el usuario escribe "." (llega como texto en el teclado del móvil).
    expect(normalizeTypedDecimal('12', '12.', 3)).toBe('12,');
    // Con miles ya formateados: "1.234" + "." al final.
    expect(normalizeTypedDecimal('1.234', '1.234.', 6)).toBe('1.234,');
  });

  it('los puntos de miles que ya estaban no se tocan', () => {
    expect(normalizeTypedDecimal('1.234', '1.2345', 6)).toBe('1.2345');
    expect(normalizeTypedDecimal('1.234', '1.23', 4)).toBe('1.23'); // borrar un dígito
  });

  it('al pegar "12.50" se entiende como decimal, y "1.234" como miles', () => {
    expect(normalizeTypedDecimal('', '12.50', 5)).toBe('12,50');
    expect(normalizeTypedDecimal('', '1.234', 5)).toBe('1.234');
  });
});
