/** Filas por petición: el máximo que devuelve Supabase por defecto. */
export const PAGE_SIZE = 1000;

/**
 * Trae todas las filas de una consulta pidiéndolas por tandas. La consulta tiene que aplicar
 * `.range(from, to)` y ordenar por algo único (p. ej. acabando en `.order('id')`); si no, las
 * tandas pueden repetir u omitir filas.
 *
 * Si una tanda falla se devuelve el error junto a lo leído hasta entonces: quien vaya a escribir
 * o borrar a partir de estos datos no debe hacerlo.
 */
export async function fetchAll<T = any>(
  query: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<{ data: T[]; error: unknown }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await query(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { data: rows, error: null };
  }
}
