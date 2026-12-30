'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthGrid, tripDates, tripDateRange, type TripSummary } from '@/lib/trips';
import { cn, formatCurrency } from '@/lib/utils';
import TripFlag from './TripFlag';
import { plural } from './shared';

const MONTHS = Array.from({ length: 12 }, (_, m) => format(new Date(2000, m, 1), 'LLLL', { locale: es }));
const day = (d: string) => format(parseISO(d), 'EEE d MMM', { locale: es });

/** El año de un vistazo y, debajo, la agenda: qué viaje cae en qué días. */
export default function TripCalendar({ trips, today }: { trips: TripSummary[]; today: string }) {
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(() => {
    const years = trips.map(t => Number(t.start_date.slice(0, 4)));
    return years.includes(thisYear) || !years.length ? thisYear : Math.max(...years);
  });

  const marked = tripDates(trips, year);
  const byId = new Map(trips.map(t => [t.id, t]));
  const inYear = trips
    .filter(t => t.start_date <= `${year}-12-31` && t.end_date >= `${year}-01-01`)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  const agenda = MONTHS.map((name, m) => {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    // Un viaje que empezó el año anterior aparece en enero.
    return { name, m, trips: inYear.filter(t => (t.start_date < `${year}-01-01` ? `${year}-01` : t.start_date.slice(0, 7)) === prefix) };
  }).filter(a => a.trips.length > 0);

  const arrow = 'flex h-10 w-10 items-center justify-center rounded-xl text-foreground hover:bg-muted';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setYear(y => y - 1)} className={arrow} aria-label="Año anterior"><ChevronLeft className="h-5 w-5" /></button>
        <div className="text-center">
          <p className="text-xl font-bold tabular-nums text-foreground">{year}</p>
          <p className="text-xs text-muted-foreground">{plural(inYear.length, 'viaje', 'viajes')} · {plural(marked.size, 'día fuera', 'días fuera')}</p>
        </div>
        <button type="button" onClick={() => setYear(y => y + 1)} className={arrow} aria-label="Año siguiente"><ChevronRight className="h-5 w-5" /></button>
      </div>

      <div className="grid grid-cols-3 gap-x-3 gap-y-4 rounded-3xl border border-border bg-card p-3 sm:grid-cols-4 sm:p-5 lg:grid-cols-6">
        {MONTHS.map((name, m) => {
          const { blanks, dates } = monthGrid(year, m);
          return (
            <div key={name}>
              <p className="mb-1 text-xs font-semibold capitalize text-foreground">{name}</p>
              <div className="grid grid-cols-7 gap-px text-center text-[9px] leading-none tabular-nums sm:text-[11px]">
                {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
                {dates.map(date => {
                  const trip = byId.get(marked.get(date) ?? '');
                  const cell = cn('flex aspect-square items-center justify-center rounded-[3px]', date === today && 'ring-1 ring-foreground');
                  const n = Number(date.slice(8));
                  return trip ? (
                    <Link key={date} href={`/dashboard/viajes/${trip.id}`} title={trip.name} aria-label={`${day(date)}: ${trip.name}`} className={cn(cell, 'bg-[var(--trip)] font-bold text-white')}>
                      {n}
                    </Link>
                  ) : (
                    <span key={date} className={cn(cell, 'text-muted-foreground')}>{n}</span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {agenda.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Ningún viaje en {year}.</p>
      ) : (
        agenda.map(a => (
          <section key={a.m}>
            <h2 className="mb-2 px-1 text-sm font-semibold capitalize text-foreground">{a.name}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {a.trips.map(t => (
                <li key={t.id}>
                  <Link href={`/dashboard/viajes/${t.id}`} className="flex items-center gap-3 p-3 hover:bg-muted/60 active:bg-muted">
                    <TripFlag code={t.country_code} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">{t.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t.days === 1 ? day(t.start_date) : `${day(t.start_date)} → ${day(t.end_date)}`}
                        <span className="sr-only"> {tripDateRange(t)}</span>
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold tabular-nums text-foreground">{formatCurrency(t.spend.total)}</span>
                      <span className="block text-xs text-muted-foreground">{plural(t.days, 'día', 'días')}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
