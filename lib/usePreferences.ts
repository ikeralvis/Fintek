'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_PREFERENCES, parsePreferences, type Preferences } from '@/lib/preferences';

/** `missing`: falta ejecutar sql/user_preferences.sql; se usan los valores de serie. */
type State = { preferences: Preferences; status: 'loading' | 'ready' | 'missing' | 'error' };

const INITIAL: State = { preferences: DEFAULT_PREFERENCES, status: 'loading' };
let state = INITIAL;
let requested = false;
const listeners = new Set<() => void>();

const set = (next: State) => { state = next; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

async function load() {
  requested = true;
  try {
    // RLS solo deja ver la fila propia.
    const { data, error } = await createClient().from('user_preferences').select('data').maybeSingle();
    if (!error) return set({ preferences: parsePreferences(data?.data), status: 'ready' });
    const missing = error.code === '42P01' || error.code === 'PGRST205';
    requested = missing;
    set({ preferences: DEFAULT_PREFERENCES, status: missing ? 'missing' : 'error' });
  } catch {
    // Sin preferencias la app sigue con los valores de serie.
    requested = false;
    set({ preferences: DEFAULT_PREFERENCES, status: 'error' });
  }
}

/** Guarda y aplica al momento; si falla, vuelve a lo anterior y devuelve `false`. */
async function save(preferences: Preferences): Promise<boolean> {
  const previous = state;
  set({ ...state, preferences });
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = user
    ? await supabase.from('user_preferences').upsert({ user_id: user.id, data: preferences, updated_at: new Date().toISOString() })
    : { error: true };
  if (error) set(previous);
  return !error;
}

export function usePreferences() {
  const current = useSyncExternalStore(subscribe, () => state, () => INITIAL);
  useEffect(() => { if (!requested) void load(); }, []);
  return { ...current, save };
}
