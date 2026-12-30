'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Plane, Plus } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboard } from '@/lib/DashboardContext';
import { countryName } from '@/lib/countries';
import { useTrips, type TripDraft } from '@/lib/useTrips';
import { groupTrips, summarize, tripDateRange, tripStatus, type TripSummary } from '@/lib/trips';
import { todayLocal } from '@/lib/utils/localDate';
import { formatCurrency } from '@/lib/utils';
import TripFlag from './TripFlag';
import TripFormDialog from './TripFormDialog';
import TripCalendar from './TripCalendar';
import TripStats from './TripStats';
import { LoadError, Segmented, enter, plural } from './shared';

export type TripsTab = 'viajes' | 'calendario' | 'estadisticas';

export default function TripsView({ initialTab }: { initialTab: TripsTab }) {
  const router = useRouter();
  const { categories } = useDashboard();
  const { state, transactions, loadingHistory, reload, saveTrip } = useTrips();
  const [tab, setTab] = useState<TripsTab>(initialTab);
  const [creating, setCreating] = useState(false);
  const today = todayLocal();

  const summaries = useMemo(
    () => (state.status === 'ready' ? summarize(state.trips, state.links, transactions) : []),
    [state, transactions],
  );

  // En la URL para volver a la misma pestaña desde un viaje, sin recargar.
  const changeTab = (next: TripsTab) => {
    setTab(next);
    window.history.replaceState(null, '', next === 'viajes' ? '/dashboard/viajes' : `/dashboard/viajes?vista=${next}`);
  };

  const create = async (draft: TripDraft) => {
    const { id, error } = await saveTrip(draft);
    if (id) router.push(`/dashboard/viajes/${id}?nuevo=1`);
    return { error };
  };

  const ready = state.status === 'ready' && !loadingHistory;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 pt-6 md:px-6 md:pb-10">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Viajes</h1>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={state.status !== 'ready'}
          className="flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform duration-150 ease-out active:scale-[0.97] motion-reduce:transform-none"
        >
          <Plus className="h-4 w-4" /> Nuevo viaje
        </button>
      </header>

      {state.status === 'error' && <LoadError missingTable={state.missingTable} onRetry={reload} />}

      {state.status !== 'error' && !ready && (
        <div className="space-y-3">
          <Skeleton className="h-11 rounded-xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      )}

      {ready && summaries.length === 0 && (
        <div className="rounded-3xl border border-border bg-card px-6 py-14 text-center">
          <Plane className="mx-auto h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-4 text-base font-semibold text-foreground">Aún no hay viajes</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
            Pon destino y fechas, y elige qué pagos fueron del viaje para saber cuánto te costó.
          </p>
          <button type="button" onClick={() => setCreating(true)} className="mt-5 min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">
            Crear el primero
          </button>
        </div>
      )}

      {ready && summaries.length > 0 && (
        <>
          <div className="mb-4 md:max-w-md">
            <Segmented
              label="Vista"
              value={tab}
              onChange={changeTab}
              options={[
                { value: 'viajes', label: 'Viajes' },
                { value: 'calendario', label: 'Calendario' },
                { value: 'estadisticas', label: 'Estadísticas' },
              ]}
            />
          </div>
          {tab === 'viajes' && <TripList trips={summaries} today={today} />}
          {tab === 'calendario' && <TripCalendar trips={summaries} today={today} />}
          {tab === 'estadisticas' && <TripStats trips={summaries} categories={categories} today={today} />}
        </>
      )}

      {creating && <TripFormDialog onClose={() => setCreating(false)} onSave={create} />}
    </div>
  );
}

function TripList({ trips, today }: { trips: TripSummary[]; today: string }) {
  const [by, setBy] = useState<'year' | 'country'>('year');
  const current = trips.filter(t => tripStatus(t, today) !== 'past').sort((a, b) => a.start_date.localeCompare(b.start_date));
  const past = trips.filter(t => tripStatus(t, today) === 'past');

  return (
    <div className="space-y-6">
      {current.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {current.map((t, i) => <TripCard key={t.id} trip={t} today={today} index={i} />)}
        </ul>
      )}

      {past.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">Ya hechos</h2>
            <div className="w-44">
              <Segmented label="Agrupar por" value={by} onChange={setBy} options={[{ value: 'year', label: 'Año' }, { value: 'country', label: 'País' }]} />
            </div>
          </div>
          {groupTrips(past, by).map(g => (
            <section key={g.key || 'none'}>
              <div className="mb-2 flex items-center gap-2 px-1">
                {by === 'country' && <TripFlag code={g.key || null} size="sm" />}
                <h3 className="flex-1 text-sm font-semibold text-foreground">{by === 'year' ? g.key : countryName(g.key)}</h3>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {plural(g.items.length, 'viaje', 'viajes')} · {formatCurrency(g.total)}
                </p>
              </div>
              <ul className="grid gap-3 md:grid-cols-2">
                {g.items.map((t, i) => <TripCard key={t.id} trip={t} today={today} index={i} />)}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

function TripCard({ trip, today, index }: { trip: TripSummary; today: string; index: number }) {
  const status = tripStatus(trip, today);
  const until = differenceInCalendarDays(parseISO(trip.start_date), parseISO(today));
  const note = status === 'ongoing'
    ? `En curso · día ${differenceInCalendarDays(parseISO(today), parseISO(trip.start_date)) + 1} de ${trip.days}`
    : status === 'upcoming' ? (until === 1 ? 'Mañana' : `En ${until} días`) : plural(trip.days, 'día', 'días');

  return (
    <li {...enter(index)}>
      <Link
        href={`/dashboard/viajes/${trip.id}`}
        className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-transform duration-150 ease-out hover:bg-muted/40 active:scale-[0.98] motion-reduce:transform-none"
      >
        <TripFlag code={trip.country_code} size="lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-foreground">{trip.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{tripDateRange(trip)}</span>
          <span className={status === 'past' ? 'block text-xs text-muted-foreground' : 'block text-xs font-semibold text-[var(--trip)]'}>{note}</span>
        </span>
        <span className="text-base font-bold tabular-nums text-foreground">{formatCurrency(trip.spend.total)}</span>
      </Link>
    </li>
  );
}
