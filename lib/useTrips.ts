'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { fetchAll } from '@/lib/supabase/fetchAll';
import { useDashboard } from '@/lib/DashboardContext';
import { useYearTransactions } from '@/lib/useYearTransactions';
import { toActionError } from '@/lib/actionError';
import type { Trip, TripLinks, TripTx } from '@/lib/trips';

export type TripDraft = Omit<Trip, 'id'>;

/** Tabla inexistente: todavía no se ha ejecutado sql/trips.sql. */
const isMissingTable = (code?: string) => code === '42P01' || code === 'PGRST205';

const CHUNK = 100;
const chunks = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

type State =
  | { status: 'loading' }
  | { status: 'error'; missingTable: boolean }
  | { status: 'ready'; trips: Trip[]; links: TripLinks };

/** Viajes, sus vínculos y todos los movimientos (de cualquier año) para calcular su gasto. */
export function useTrips() {
  const { userId, transactions } = useDashboard();
  const past = useYearTransactions(userId, [], { allPast: true });
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    const supabase = createClient();
    const [trips, links] = await Promise.all([
      fetchAll<Trip>((from, to) => supabase
        .from('trips')
        .select('id, name, country_code, start_date, end_date')
        .order('start_date', { ascending: false })
        .order('id')
        .range(from, to)),
      fetchAll<{ trip_id: string; transaction_id: string }>((from, to) => supabase
        .from('trip_transactions')
        .select('trip_id, transaction_id')
        .order('transaction_id')
        .range(from, to)),
    ]);
    const error = (trips.error ?? links.error) as { code?: string } | null;
    if (error) return setState({ status: 'error', missingTable: isMissingTable(error.code) });
    setState({ status: 'ready', trips: trips.data, links: new Map(links.data.map(l => [l.transaction_id, l.trip_id])) });
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const all = useMemo<TripTx[]>(
    () => [...(transactions as TripTx[]), ...past.transactions].filter(t => t.type !== 'transfer'),
    [transactions, past.transactions],
  );

  /** Crea o actualiza. Devuelve el id o un mensaje de error. */
  const saveTrip = useCallback(async (draft: TripDraft, id?: string): Promise<{ id?: string; error?: string }> => {
    const table = createClient().from('trips');
    const query = id ? table.update(draft).eq('id', id) : table.insert(draft);
    const { data, error } = await query.select('id').single();
    if (error) return { error: toActionError(error, 'saveTrip') };
    await load();
    return { id: data.id };
  }, [load]);

  const deleteTrip = useCallback(async (id: string): Promise<string | null> => {
    const { error } = await createClient().from('trips').delete().eq('id', id);
    if (error) return toActionError(error, 'deleteTrip');
    await load();
    return null;
  }, [load]);

  /** Vincula `add` a este viaje (si estaban en otro, se mueven) y suelta `remove`. */
  const updateLinks = useCallback(async (tripId: string, add: string[], remove: string[]): Promise<string | null> => {
    const supabase = createClient();
    let failure: unknown = null;
    for (const ids of chunks(add)) {
      const { error } = await supabase
        .from('trip_transactions')
        .upsert(ids.map(transaction_id => ({ transaction_id, trip_id: tripId, user_id: userId })), { onConflict: 'transaction_id' });
      failure ??= error;
    }
    for (const ids of chunks(remove)) {
      const { error } = await supabase.from('trip_transactions').delete().eq('trip_id', tripId).in('transaction_id', ids);
      failure ??= error;
    }
    await load();
    return failure ? toActionError(failure, 'updateTripLinks') : null;
  }, [load, userId]);

  return { state, transactions: all, loadingHistory: past.loading, reload: load, saveTrip, deleteTrip, updateLinks };
}
