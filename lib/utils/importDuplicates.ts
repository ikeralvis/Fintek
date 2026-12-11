/**
 * Detección de movimientos que ya estaban apuntados. El banco y lo que se apunta a mano casi
 * nunca usan el mismo texto ni siempre la misma fecha, así que se compara por importe, sentido y
 * cercanía de fechas, y el texto solo sirve para decidir cuánto fiarse.
 */

export type Movement = {
  date: string; // yyyy-MM-dd, o '' si no se conoce
  amount: number; // siempre positivo
  /** 'out' = sale de la cuenta que se importa; 'in' = entra. */
  direction: 'in' | 'out';
  description: string;
};

export type DuplicateMatch = {
  /** 'exact': mismo día y texto parecido, se excluye. 'possible': lo decide el usuario. */
  level: 'exact' | 'possible';
  existing: Movement;
};

export const DUPLICATE_WINDOW_DAYS = 3;

// Palabras que aparecen en medio extracto y no identifican nada.
const GENERIC = new Set([
  'compra', 'pago', 'tarjeta', 'recibo', 'adeudo', 'cargo', 'abono', 'con', 'del', 'las', 'los',
  'bilbao', 'donostia', 'vitoria', 'gasteiz', 'madrid',
]);

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function similarText(a: string, b: string): boolean {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const words = (s: string) => s.split(' ').filter(w => w.length >= 3 && !GENERIC.has(w) && !/^\d+$/.test(w));
  const other = new Set(words(y));
  return words(x).some(w => other.has(w));
}

const daysBetween = (a: string, b: string) =>
  Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

/**
 * Para cada fila a importar, el movimiento ya apuntado con el que coincide (o null). Cada
 * movimiento existente se empareja con una sola fila: si hay dos cafés iguales en el extracto y
 * solo uno apuntado, el otro se importa.
 */
export function findDuplicates(rows: Movement[], existing: Movement[]): (DuplicateMatch | null)[] {
  const byKey = new Map<string, number[]>();
  const key = (m: Movement) => `${m.direction}|${Math.round(m.amount * 100)}`;
  existing.forEach((m, i) => byKey.set(key(m), [...(byKey.get(key(m)) ?? []), i]));

  const pairs: { row: number; other: number; days: number; similar: boolean }[] = [];
  rows.forEach((row, r) => {
    if (!row.date) return;
    for (const i of byKey.get(key(row)) ?? []) {
      const days = daysBetween(row.date, existing[i].date.slice(0, 10));
      if (days > DUPLICATE_WINDOW_DAYS) continue;
      const similar = similarText(row.description, existing[i].description);
      // Con otro texto, solo se avisa si las fechas casi coinciden.
      if (!similar && days > 1) continue;
      pairs.push({ row: r, other: i, days, similar });
    }
  });
  pairs.sort((a, b) => a.days - b.days || Number(b.similar) - Number(a.similar));

  const result: (DuplicateMatch | null)[] = rows.map(() => null);
  const used = new Set<number>();
  for (const p of pairs) {
    if (result[p.row] || used.has(p.other)) continue;
    used.add(p.other);
    result[p.row] = { level: p.days === 0 && p.similar ? 'exact' : 'possible', existing: existing[p.other] };
  }
  return result;
}
