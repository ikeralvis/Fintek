'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { toActionError } from '@/lib/actionError';
import { createToken, hashToken } from '@/lib/shortcutPayment';

/**
 * Crea el token del atajo (sustituye al anterior, que deja de valer). Se devuelve una única vez:
 * en la base de datos solo queda su huella.
 */
export async function createShortcutToken(accountId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { token: null, error: 'No autenticado' };
  if (!z.string().uuid().safeParse(accountId).success) return { token: null, error: 'Elige una cuenta' };

  try {
    const token = createToken();
    // RLS comprueba que la cuenta es del usuario.
    const { error } = await supabase.from('api_tokens').upsert(
      { user_id: user.id, account_id: accountId, token_hash: hashToken(token), created_at: new Date().toISOString(), last_used_at: null },
      { onConflict: 'user_id' },
    );
    if (error) throw error;
    return { token, error: null };
  } catch (err) {
    return { token: null, error: toActionError(err, 'createShortcutToken') };
  }
}
