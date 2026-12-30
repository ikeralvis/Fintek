'use client';

import { ShareImageModal } from '@/components/ui/share-image';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { ArrowLeft, Share2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboard } from '@/lib/DashboardContext';
import { countryName } from '@/lib/countries';
import { useTrips, type TripDraft } from '@/lib/useTrips';
import {
  linkedTransactions, suggestedIds, tripDateRange, tripDays, tripDiary, tripSpend,
  type DayGroup, type TripTx,
} from '@/lib/trips';
import { todayLocal } from '@/lib/utils/localDate';
import { cn, formatCurrency } from '@/lib/utils';
import TripFlag from './TripFlag';
import TripFormDialog from './TripFormDialog';
import TripTransactionPicker from './TripTransactionPicker';
import { Bars, CategoryBadge, LoadError, Stat, enter, type Category } from './shared';

const card = 'rounded-3xl border border-border bg-card p-5';
const iconButton = 'flex h-10 w-10 items-center justify-center rounded-xl text-foreground hover:bg-muted';

export default function TripDetailView({ tripId, isNew }: { tripId: string; isNew: boolean }) {
  const router = useRouter();
  const { categories, accounts } = useDashboard();
  const { state, transactions, loadingHistory, reload, saveTrip, deleteTrip, updateLinks } = useTrips();
  const [dialog, setDialog] = useState<'edit' | 'pick' | null>(null);
  // Un viaje recién creado abre el selector con los gastos de sus fechas ya marcados.
  const [proposing, setProposing] = useState(isNew);
  const today = todayLocal();

  const trip = state.status === 'ready' ? state.trips.find(t => t.id === tripId) : undefined;
  const linked = useMemo(
    () => (state.status === 'ready' ? linkedTransactions(tripId, state.links, transactions) : []),
    [state, transactions, tripId],
  );
  const spend = useMemo(() => tripSpend(linked), [linked]);
  const [sharing, setSharing] = useState(false);
  const ready = state.status === 'ready' && !loadingHistory;

  const closePicker = () => {
    setDialog(null);
    if (proposing) {
      setProposing(false);
      window.history.replaceState(null, '', `/dashboard/viajes/${tripId}`);
    }
  };

  const unlink = async (t: TripTx) => {
    const error = await updateLinks(tripId, [], [t.id]);
    if (error) return toast.error(error);
    toast('Quitado del viaje', {
      description: t.description ?? undefined,
      action: { label: 'Deshacer', onClick: () => { updateLinks(tripId, [t.id], []).then(e => e && toast.error(e)); } },
    });
  };

  const edit = async (draft: TripDraft) => {
    const { error } = await saveTrip(draft, tripId);
    if (!error) setDialog(null);
    return { error };
  };

  const remove = async () => {
    const accepted = await confirmAction({
      title: `¿Borrar el viaje a ${trip?.name}?`,
      description: 'Se pierde el viaje y sus vínculos. Los movimientos no se tocan.',
      confirmLabel: 'Borrar viaje',
    });
    if (!accepted) return;
    const error = await deleteTrip(tripId);
    if (error) return toast.error(error);
    toast.success('Viaje borrado. Tus movimientos siguen ahí.');
    router.replace('/dashboard/viajes');
  };

  const back = (
    <Link href="/dashboard/viajes" className={cn(iconButton, '-ml-2')} aria-label="Volver a viajes">
      <ArrowLeft className="h-5 w-5" />
    </Link>
  );

  if (!ready || !trip) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-32 pt-4 md:px-6">
        {back}
        {state.status === 'error' ? (
          <LoadError missingTable={state.missingTable} onRetry={reload} />
        ) : ready ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Este viaje no existe o se ha borrado.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <Skeleton className="h-40 rounded-3xl" />
            <Skeleton className="h-64 rounded-3xl" />
          </div>
        )}
      </div>
    );
  }

  const days = tripDays(trip);
  const diary = tripDiary(trip, linked, spend.counted, today);
  const catById = new Map((categories as Category[]).map(c => [c.id, c]));
  const picking = dialog === 'pick' || proposing;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 pt-4 md:px-6 md:pb-10">
      <div className="mb-3 flex items-center justify-between">
        {back}
        <div className="flex gap-1">
          <button type="button" onClick={() => setSharing(true)} className={iconButton} aria-label="Compartir como imagen"><Share2 className="h-4 w-4" /></button>
          <button type="button" onClick={() => setDialog('edit')} className={iconButton} aria-label="Editar viaje"><Pencil className="h-4 w-4" /></button>
          <button type="button" onClick={remove} className={iconButton} aria-label="Borrar viaje"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <ShareImageModal
        filename={`Fintek_viaje_${trip.start_date}`}
        onClose={() => setSharing(false)}
        data={sharing ? {
          kicker: 'Mi viaje',
          title: trip.name,
          heroLabel: tripDateRange(trip),
          hero: formatCurrency(spend.total),
          stats: [
            { label: days === 1 ? 'Día' : 'Días', value: String(days) },
            { label: 'Por día', value: formatCurrency(spend.total / days) },
            { label: 'Movimientos', value: String(linked.length) },
          ],
          barsTitle: 'En qué se ha ido',
          bars: spend.byCategory.slice(0, 5).map(c => {
            const category = c.categoryId ? catById.get(c.categoryId) : undefined;
            const color = category?.color ?? '';
            return {
              label: category?.name ?? 'Sin categoría',
              value: formatCurrency(c.amount),
              share: spend.expenses > 0 ? c.amount / spend.expenses : 0,
              color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#71717a',
            };
          }),
        } : null}
      />

      <div className="space-y-4 md:grid md:grid-cols-5 md:items-start md:gap-5 md:space-y-0">
        <div className="space-y-4 md:col-span-2">
          <section className={card}>
            <div className="flex items-center gap-4">
              <TripFlag code={trip.country_code} size="lg" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight text-foreground">{trip.name}</h1>
                <p className="truncate text-xs text-muted-foreground">
                  {trip.country_code ? `${countryName(trip.country_code)} · ` : ''}{tripDateRange(trip)}
                </p>
              </div>
            </div>
            <p className="mt-5 text-4xl font-bold tracking-tight tabular-nums text-foreground">{formatCurrency(spend.total)}</p>
            {spend.incomes > 0 && (
              <p className="text-xs tabular-nums text-muted-foreground">
                {formatCurrency(spend.expenses)} gastados − {formatCurrency(spend.incomes)} que te han devuelto
              </p>
            )}
            <dl className="mt-4 grid grid-cols-3 gap-3">
              <Stat label={days === 1 ? 'Día' : 'Días'} value={days} />
              <Stat label="Por día" value={formatCurrency(spend.total / days)} />
              <Stat label="Movimientos" value={linked.length} />
            </dl>
            <button
              type="button"
              onClick={() => setDialog('pick')}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none"
            >
              <Plus className="h-4 w-4" /> {linked.length ? 'Añadir o quitar movimientos' : 'Añadir movimientos'}
            </button>
          </section>

          {spend.byCategory.length > 0 && (
            <section className={card}>
              <h2 className="mb-4 text-sm font-semibold text-foreground">En qué se ha ido</h2>
              <Bars
                bars={spend.byCategory.map(c => {
                  const cat = c.categoryId ? catById.get(c.categoryId) : undefined;
                  return {
                    key: c.categoryId ?? 'none',
                    label: cat?.name ?? 'Sin categoría',
                    hint: spend.expenses ? `${Math.round((c.amount / spend.expenses) * 100)} %` : undefined,
                    value: c.amount,
                    color: cat?.color,
                    icon: <CategoryBadge category={cat} className="h-6 w-6 rounded-md" />,
                  };
                })}
              />
            </section>
          )}
        </div>

        <div className="space-y-5 md:col-span-3">
          {linked.length === 0 && (
            <p className="rounded-3xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
              Todavía no hay movimientos. Añade lo que pagaste, también vuelos u hotel comprados antes.
            </p>
          )}
          {linked.length > 0 && (
            <>
              <DiarySection title="Antes del viaje" groups={diary.before} catById={catById} counted={spend.counted} onUnlink={unlink} />
              <DiarySection title="Día a día" groups={diary.during} catById={catById} counted={spend.counted} onUnlink={unlink} />
              <DiarySection title="Después" groups={diary.after} catById={catById} counted={spend.counted} onUnlink={unlink} />
            </>
          )}
        </div>
      </div>

      {dialog === 'edit' && <TripFormDialog trip={trip} onClose={() => setDialog(null)} onSave={edit} />}

      {picking && state.status === 'ready' && (
        <TripTransactionPicker
          trip={trip}
          trips={state.trips}
          links={state.links}
          transactions={transactions}
          categories={categories}
          accounts={accounts}
          preselect={proposing ? suggestedIds(trip, state.links, transactions) : []}
          onClose={closePicker}
          onSave={(add, drop) => updateLinks(tripId, add, drop)}
        />
      )}
    </div>
  );
}

function DiarySection({ title, groups, catById, counted, onUnlink }: {
  title: string;
  groups: DayGroup<TripTx>[];
  catById: Map<string, Category>;
  counted: Map<string, number>;
  onUnlink: (t: TripTx) => void;
}) {
  if (groups.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 px-1 text-base font-semibold text-foreground">{title}</h2>
      <ol className="space-y-4">
        {groups.map((g, i) => (
          <li key={g.date} {...enter(i)}>
            <div className="mb-1.5 flex items-baseline gap-2 px-1">
              <h3 className="text-sm font-semibold text-foreground">
                {g.day ? `Día ${g.day}` : format(parseISO(g.date), 'd MMM yyyy', { locale: es })}
              </h3>
              {g.day && <span className="text-xs text-muted-foreground">{format(parseISO(g.date), 'EEEE d MMM', { locale: es })}</span>}
              <span className="ml-auto text-sm tabular-nums text-muted-foreground">{g.items.length ? formatCurrency(g.total) : 'Sin gastos'}</span>
            </div>
            {g.items.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {g.items.map(t => {
                  const cat = t.category_id ? catById.get(t.category_id) : undefined;
                  const amount = Number(t.amount);
                  const counts = counted.get(t.id) ?? 0;
                  return (
                    <li key={t.id} className="flex items-center gap-3 py-2 pl-4 pr-1.5">
                      <CategoryBadge category={cat} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{t.description || cat?.name || 'Movimiento'}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {cat?.name ?? 'Sin categoría'}
                          {counts !== amount && ` · cuenta ${formatCurrency(counts)}`}
                        </span>
                      </span>
                      <span className={cn('text-sm font-semibold tabular-nums', t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
                        {t.type === 'income' ? '+' : ''}{formatCurrency(amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUnlink(t)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Quitar del viaje: ${t.description || 'movimiento'}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
