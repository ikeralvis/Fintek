'use client';

import Link from 'next/link';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { countryName } from '@/lib/countries';
import { groupTrips, tripDateRange, type TripSummary } from '@/lib/trips';
import { formatCurrency } from '@/lib/utils';
import TripFlag from './TripFlag';
import { Bars, Stat, plural } from './shared';

type Category = { id: string; name: string; icon?: string };

const card = 'rounded-3xl border border-border bg-card p-5';

/** Todos los viajes juntos: cuánto, dónde y en qué. Los que aún no han empezado no cuentan días. */
export default function TripStats({ trips, categories, today }: { trips: TripSummary[]; categories: Category[]; today: string }) {
  const done = trips.filter(t => t.start_date <= today);
  const total = trips.reduce((a, t) => a + t.spend.total, 0);
  const days = done.reduce((a, t) => a + t.days, 0);
  const doneTotal = done.reduce((a, t) => a + t.spend.total, 0);
  const countries = new Set(done.map(t => t.country_code).filter(Boolean));

  const byCategory = new Map<string | null, number>();
  for (const t of trips) {
    for (const c of t.spend.byCategory) byCategory.set(c.categoryId, (byCategory.get(c.categoryId) ?? 0) + c.amount);
  }
  const catBars = [...byCategory]
    .sort((a, b) => b[1] - a[1])
    .map(([id, value]) => {
      const c = categories.find(x => x.id === id);
      return { key: id ?? 'none', label: c?.name ?? 'Sin categoría', value, icon: <CategoryIcon name={c?.icon} className="h-4 w-4 text-muted-foreground" /> };
    });

  const priciest = [...trips].sort((a, b) => b.spend.total - a.spend.total).slice(0, 5).filter(t => t.spend.total > 0);

  return (
    <div className="space-y-4 md:grid md:grid-cols-2 md:items-start md:gap-4 md:space-y-0">
      <section className={`${card} md:col-span-2`}>
        <h2 className="text-sm text-muted-foreground">Gastado en viajes</h2>
        <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">{formatCurrency(total)}</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Viajes" value={done.length} />
          <Stat label="Países" value={countries.size} />
          <Stat label="Días fuera" value={days} />
          <Stat label="Media por día" value={days ? formatCurrency(doneTotal / days) : '—'} />
        </dl>
      </section>

      <section className={card}>
        <h2 className="mb-4 text-sm font-semibold text-foreground">Por país</h2>
        <Bars
          bars={groupTrips(trips, 'country').map(g => ({
            key: g.key || 'none',
            label: countryName(g.key),
            hint: plural(g.items.length, 'viaje', 'viajes'),
            value: g.total,
            icon: <TripFlag code={g.key || null} size="sm" />,
          }))}
        />
      </section>

      <section className={card}>
        <h2 className="mb-4 text-sm font-semibold text-foreground">Por año</h2>
        <Bars bars={groupTrips(trips, 'year').map(g => ({ key: g.key, label: g.key, hint: plural(g.days, 'día', 'días'), value: g.total }))} />
      </section>

      <section className={card}>
        <h2 className="mb-4 text-sm font-semibold text-foreground">En qué se va</h2>
        {catBars.length ? <Bars bars={catBars} /> : <p className="text-sm text-muted-foreground">Vincula movimientos a un viaje para verlo.</p>}
      </section>

      <section className={card}>
        <h2 className="mb-2 text-sm font-semibold text-foreground">Los más caros</h2>
        {priciest.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay gasto.</p>}
        <ul className="divide-y divide-border">
          {priciest.map(t => (
            <li key={t.id}>
              <Link href={`/dashboard/viajes/${t.id}`} className="flex items-center gap-3 py-2.5">
                <TripFlag code={t.country_code} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{tripDateRange(t)}</span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-semibold tabular-nums text-foreground">{formatCurrency(t.spend.total)}</span>
                  <span className="block text-xs tabular-nums text-muted-foreground">{formatCurrency(t.spend.total / t.days)}/día</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
