'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { toActionError } from '@/lib/actionError';
import { createToken, hashToken } from '@/lib/shortcutPayment';
import { CARD_COLOR_VALUES } from '@/lib/cardColors';

const MAX_TOKENS = 10;

const InputSchema = z.object({
  name: z.string().trim().min(1, 'Ponle un nombre').max(40, 'Nombre demasiado largo'),
  accountId: z.string().uuid('Elige una cuenta'),
  color: z.enum(CARD_COLOR_VALUES, 'Elige un color'),
});

/**
 * Crea un token para un atajo más (los anteriores siguen valiendo). Se devuelve una única vez:
 * en la base de datos solo queda su huella.
 */
export async function createShortcutToken(name: string, accountId: string, color: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { token: null, error: 'No autenticado' };
  const input = InputSchema.safeParse({ name, accountId, color });
  if (!input.success) return { token: null, error: input.error.issues[0].message };

  try {
    const { count, error: countError } = await supabase
      .from('api_tokens')
      .select('id', { count: 'exact', head: true });
    if (countError) throw countError;
    if ((count ?? 0) >= MAX_TOKENS) return { token: null, error: `Máximo ${MAX_TOKENS} atajos: revoca alguno` };

    const token = createToken();
    // RLS comprueba que la cuenta es del usuario.
    const { error } = await supabase.from('api_tokens').insert({
      user_id: user.id,
      name: input.data.name,
      account_id: input.data.accountId,
      color: input.data.color,
      token_hash: hashToken(token),
    });
    if (error) throw error;
    return { token, error: null };
  } catch (err) {
    return { token: null, error: toActionError(err, 'createShortcutToken') };
  }
}
