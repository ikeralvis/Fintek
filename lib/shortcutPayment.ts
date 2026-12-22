/** Lo que envía el atajo de Apple Pay, convertido en un pago pendiente. Solo para el servidor. */
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { parseAmount, parseDate } from '@/lib/utils/importParsing';
import { todayInSpain } from '@/lib/utils/localDate';

const TOKEN_PREFIX = 'ftk_';

export const createToken = () => TOKEN_PREFIX + randomBytes(32).toString('base64url');

/** En la base de datos solo se guarda esta huella: el token no se puede recuperar de ella. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function bearerToken(header: string | null): string | null {
  const match = /^Bearer\s+(ftk_[A-Za-z0-9_-]{20,100})\s*$/.exec(header ?? '');
  return match ? match[1] : null;
}

// Atajos manda cada campo como texto o número según cómo se monte: se aceptan los dos.
const field = z.union([z.string(), z.number()]).nullish();
const PayloadSchema = z.object({ amount: field, merchant: field, name: field, date: field, card: field });

export type Payment = {
  /** null si no llegó o no se entiende: el usuario lo rellena al confirmar. */
  amount: number | null;
  description: string;
  transaction_date: string;
  card: string | null;
};

const text = (value: unknown, max: number) =>
  String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function parsePayment(body: unknown, now = new Date()): Payment | null {
  const parsed = PayloadSchema.safeParse(body);
  if (!parsed.success) return null;
  const { amount, merchant, name, date, card } = parsed.data;

  const value = Math.abs(parseAmount(amount) ?? 0);
  const rounded = value > 0 && value < 1_000_000 ? Math.round(value * 100) / 100 : null;
  const description = text(merchant, 120) || text(name, 120);
  // Sin importe ni comercio no hay nada que confirmar.
  if (!rounded && !description) return null;

  return {
    amount: rounded || null,
    description: description || 'Pago con Apple Pay',
    transaction_date: parseDate(date) ?? todayInSpain(now),
    card: text(card, 60) || null,
  };
}

/** Lee el cuerpo sin pasar de `maxBytes`: devuelve null en cuanto se pasa, sin cargar el resto. */
export async function readLimitedText(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
