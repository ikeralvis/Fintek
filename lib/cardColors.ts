/** Colores de las tarjetas de los atajos. Todos admiten texto blanco encima. */
export const CARD_COLORS = [
  { value: '#27272a', label: 'Negro' },
  { value: '#1e3a8a', label: 'Azul marino' },
  { value: '#1d64d8', label: 'Azul' },
  { value: '#0f766e', label: 'Verde azulado' },
  { value: '#15803d', label: 'Verde' },
  { value: '#c2410c', label: 'Naranja' },
  { value: '#be123c', label: 'Rojo' },
  { value: '#be185d', label: 'Rosa' },
  { value: '#6d28d9', label: 'Morado' },
  { value: '#57534e', label: 'Gris' },
] as const;

export const DEFAULT_CARD_COLOR = CARD_COLORS[0].value;
export const CARD_COLOR_VALUES = CARD_COLORS.map(c => c.value) as [string, ...string[]];
