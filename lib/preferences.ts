/** Preferencias del usuario sobre sugerencias, avisos y automatismos. */
import { matchCategoryFromText } from '@/lib/transactionSuggestions';

export type CategoryRule = { contains: string; categoryId: string };

export type Preferences = {
  suggestions: { autoCategory: boolean };
  /** Reglas propias: mandan sobre las sugerencias de serie. */
  rules: CategoryRule[];
  internalMoves: { enabled: boolean; dayMargin: number; excludedCategoryIds: string[]; excludedWords: string[] };
};

export const DEFAULT_PREFERENCES: Preferences = {
  suggestions: { autoCategory: true },
  rules: [],
  internalMoves: { enabled: true, dayMargin: 2, excludedCategoryIds: [], excludedWords: [] },
};

export const normalizeText = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

const object = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : []);

/** Lo guardado es JSON libre: se completa con los valores de serie y se descarta lo que no encaje. */
export function parsePreferences(raw: unknown): Preferences {
  const root = object(raw);
  const moves = object(root.internalMoves);
  const margin = Number(moves.dayMargin);
  return {
    suggestions: { autoCategory: object(root.suggestions).autoCategory !== false },
    rules: (Array.isArray(root.rules) ? root.rules : []).flatMap(r => {
      const { contains, categoryId } = object(r);
      return typeof contains === 'string' && contains.trim() && typeof categoryId === 'string' ? [{ contains, categoryId }] : [];
    }),
    internalMoves: {
      enabled: moves.enabled !== false,
      dayMargin: Number.isInteger(margin) && margin >= 0 && margin <= 7 ? margin : DEFAULT_PREFERENCES.internalMoves.dayMargin,
      excludedCategoryIds: strings(moves.excludedCategoryIds),
      excludedWords: strings(moves.excludedWords),
    },
  };
}

/** Categoría de la primera regla propia cuyo texto aparece en el concepto. */
export function categoryFromRules(text: string, rules: CategoryRule[], categories: { id: string }[]): string | undefined {
  const target = normalizeText(text);
  return rules.find(r => {
    const needle = normalizeText(r.contains);
    return needle && target.includes(needle) && categories.some(c => c.id === r.categoryId);
  })?.categoryId;
}

/** Categoría a sugerir mientras se escribe: regla propia y, si no, las de serie. */
export function suggestCategoryId(text: string, categories: { id: string; name: string }[], preferences: Preferences): string | undefined {
  if (!preferences.suggestions.autoCategory) return undefined;
  return categoryFromRules(text, preferences.rules, categories) ?? matchCategoryFromText(text, categories)?.id;
}
