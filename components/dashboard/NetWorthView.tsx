'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { ArrowLeft } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { GROUPS, groupOf, monthlyNetWorth, yearChanges, type AccountChange, type GroupKey, type NwAccount, type NwData } from '@/lib/netWorth';
import { cn, formatCurrency as fmt } from '@/lib/utils';

type Account = NwAccount & { bankName: string };

// Paleta validada para daltonismo, con sus pasos de modo claro y oscuro.
const PALETTE = '[--nw-cash:#257de0] [--nw-savings:#f47230] [--nw-investment:#00b894] dark:[--nw-cash:#338ced] dark:[--nw-savings:#e76624] dark:[--nw-investment:#00a888]';
const color = (key: GroupKey) => `var(--nw-${key})`;
const CHART_CONFIG: ChartConfig = Object.fromEntries(GROUPS.map(g => [g.key, { label: g.label, color: color(g.key) }]));
const EASE = [0.16, 1, 0.3, 1] as const;

const signed = (n: number) => `${n > 0 ? '+' : ''}${fmt(n)}`;
const tone = (n: number) => (n > 0 ? 'text-secondary-600 dark:text-secondary-400' : n < 0 ? 'text-accent-600 dark:text-accent-400' : 'text-muted-foreground');
// Sin espacios: Recharts parte en dos líneas las etiquetas del eje que los llevan.
const compact = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k€` : `${Math.round(n)}€`);
const shortDate = (d: string) => format(parseISO(d), 'd MMM', { locale: es });

export default function NetWorthView({ accounts, data, today, incomplete }: {
  accounts: Account[];
  data: NwData;
  today: string;
  incomplete: boolean;
}) {
  const year = Number(today.slice(0, 4));
  const changes = useMemo(() => yearChanges(accounts, data, year), [accounts, data, year]);
  const points = useMemo(() => monthlyNetWorth(accounts, data, parseISO(today)), [accounts, data, today]);
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div className={cn('min-h-screen bg-background pb-32 md:pb-8', PALETTE)}>
      <div className="sticky top-0 z-20 md:max-lg:static glass-nav border-b px-5 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/dashboard/cuentas" className="p-2 -ml-2 rounded-xl hover:bg-muted transition-colors" aria-label="Volver a cuentas">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </Link>
          <h1 className="text-lg font-semibold text-foreground">Patrimonio</h1>
          <div className="w-9" />
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 pt-5">
        {incomplete && (
          <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
            No se han podido cargar todos los datos. Recarga la página.
          </p>
        )}
        {accounts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border p-12 text-center">
            <p className="text-sm font-medium text-foreground">Aún no tienes cuentas</p>
            <p className="text-xs text-muted-foreground mt-1">Crea una en Cuentas para ver el reparto.</p>
          </div>
        ) : (
          <div className="md:grid md:grid-cols-2 md:gap-5 md:items-start space-y-5 md:space-y-0">
            <div className="space-y-5">
              <Distribution accounts={accounts} />
              <Evolution points={points} year={year} change={last.total - first.total} startTotal={first.total} />
            </div>
            <YearComparison changes={changes} accounts={accounts} year={year} />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Reparto por tipo (donut)
// ---------------------------------------------------------------------------------------------

function Distribution({ accounts }: { accounts: Account[] }) {
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState<GroupKey | null>(null);

  const total = accounts.reduce((a, c) => a + c.current_balance, 0);
  const groups = GROUPS.map(g => {
    const list = accounts.filter(a => groupOf(a.type) === g.key).sort((a, b) => b.current_balance - a.current_balance);
    return { ...g, list, value: list.reduce((a, c) => a + c.current_balance, 0) };
  }).filter(g => g.list.length > 0);

  // Un saldo negativo no puede ser un trozo del círculo.
  const positive = groups.reduce((a, g) => a + Math.max(0, g.value), 0);
  const visible = groups.filter(g => g.value > 0);
  const slices = visible.map((g, i) => ({
    ...g,
    length: (g.value / positive) * 100,
    offset: (visible.slice(0, i).reduce((a, p) => a + p.value, 0) / positive) * 100,
  }));
  const gap = slices.length > 1 ? 0.6 : 0;
  const share = (v: number) => (positive > 0 ? `${((Math.max(0, v) / positive) * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : '0 %');
  const focus = groups.find(g => g.key === selected);
  const toggle = (key: GroupKey) => setSelected(s => (s === key ? null : key));

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-foreground">Dónde está tu dinero</h2>

      <div className="relative mx-auto mt-4 aspect-square w-full max-w-60">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r="48" fill="none" stroke="var(--muted)" strokeWidth="14" />
          {slices.map((s, i) => (
            <motion.circle
              key={s.key}
              cx="60" cy="60" r="48" fill="none"
              stroke={color(s.key)}
              pathLength={100}
              strokeDashoffset={-s.offset}
              initial={reduce ? false : { strokeDasharray: '0 100', strokeWidth: 14, opacity: 1 }}
              animate={{
                strokeDasharray: `${Math.max(0.1, s.length - gap)} ${100 - Math.max(0.1, s.length - gap)}`,
                strokeWidth: selected === s.key ? 19 : 14,
                opacity: selected && selected !== s.key ? 0.3 : 1,
              }}
              transition={{
                strokeDasharray: { duration: 0.8, delay: i * 0.12, ease: EASE },
                default: { duration: 0.25, ease: EASE },
              }}
              className="cursor-pointer"
              onClick={() => toggle(s.key)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{focus ? (focus.key === 'savings' ? 'Ahorro' : focus.label) : 'Total'}</span>
          <motion.span
            key={focus?.key ?? 'total'}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="text-xl font-black tracking-tight tabular-nums text-foreground"
          >
            {fmt(focus ? focus.value : total)}
          </motion.span>
          {focus && <span className="text-xs tabular-nums text-muted-foreground">{share(focus.value)}</span>}
        </div>
      </div>

      <ul className="mt-4 space-y-1">
        {groups.map(g => (
          <li key={g.key}>
            <button
              type="button"
              onClick={() => toggle(g.key)}
              aria-expanded={selected === g.key}
              className={cn('flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted/60', selected === g.key && 'bg-muted')}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color(g.key) }} />
              <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{g.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{share(g.value)}</span>
              <span className="text-sm font-bold tabular-nums text-foreground">{fmt(g.value)}</span>
            </button>
            {selected === g.key && (
              <ul className="pb-1 pl-7 pr-2.5">
                {g.list.map(a => (
                  <li key={a.id}>
                    <Link href={`/dashboard/cuentas/${a.id}`} className="flex items-center justify-between gap-3 py-1.5 text-xs">
                      <span className="min-w-0 truncate text-muted-foreground">{a.bankName} · {a.name}</span>
                      <span className="font-semibold tabular-nums text-foreground">{fmt(a.current_balance)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Evolución en el año
// ---------------------------------------------------------------------------------------------

function Evolution({ points, year, change, startTotal }: {
  points: ReturnType<typeof monthlyNetWorth>;
  year: number;
  change: number;
  startTotal: number;
}) {
  const reduce = useReducedMotion();
  const chartData = points.map((p, i) => ({
    ...p,
    label: i === 0 ? 'Inicio' : i === points.length - 1 ? 'Hoy' : format(parseISO(p.date), 'MMM', { locale: es }),
  }));
  const pct = startTotal > 0 ? change / startTotal : null;

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-foreground">Evolución en {year}</h2>
      <p className={cn('mt-1 text-2xl font-black tracking-tight tabular-nums', tone(change))}>{signed(change)}</p>
      <p className="text-xs text-muted-foreground">
        {pct !== null && <>{pct > 0 ? '+' : ''}{(pct * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % · </>}
        desde {fmt(startTotal)} a 1 de enero
      </p>

      <ChartContainer config={CHART_CONFIG} className="mt-4 h-52">
        <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} tickFormatter={compact} />
          <ChartTooltip content={<ChartTooltipContent formatter={v => fmt(v)} />} />
          {GROUPS.map(g => (
            <Area
              key={g.key}
              type="monotone"
              dataKey={g.key}
              stackId="total"
              stroke={color(g.key)}
              strokeWidth={2}
              fill={color(g.key)}
              fillOpacity={0.35}
              isAnimationActive={!reduce}
            />
          ))}
        </AreaChart>
      </ChartContainer>

      <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
        {GROUPS.map(g => (
          <span key={g.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color(g.key) }} />
            {g.label}
          </span>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Cuenta a cuenta: 1 de enero vs hoy
// ---------------------------------------------------------------------------------------------

function YearComparison({ changes, accounts, year }: { changes: AccountChange[]; accounts: Account[]; year: number }) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...changes.flatMap(c => [c.start, c.now]));
  const width = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  const bankOf = (id: string) => accounts.find(a => a.id === id)?.bankName;

  const bar = (value: number, fill: string, label: string) => (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-[10px] text-muted-foreground">{label}</span>
      <div className="h-2 flex-1">
        <motion.div
          className="h-full rounded-r"
          style={{ backgroundColor: fill }}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: width(value) }}
          transition={{ duration: 0.7, ease: EASE }}
        />
      </div>
      <span className="w-24 shrink-0 text-right text-xs tabular-nums text-foreground">{fmt(value)}</span>
    </div>
  );

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-foreground">Cuenta a cuenta</h2>
      <p className="text-xs text-muted-foreground">1 de enero de {year} frente a hoy</p>

      {GROUPS.map(g => {
        const list = changes.filter(c => c.group === g.key).sort((a, b) => b.now - a.now);
        if (list.length === 0) return null;
        const groupChange = list.reduce((a, c) => a + c.change, 0);
        return (
          <div key={g.key} className="mt-5">
            <div className="flex items-center gap-2 border-b border-border pb-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color(g.key) }} />
              <h3 className="flex-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</h3>
              <span className={cn('text-xs font-bold tabular-nums', tone(groupChange))}>{signed(groupChange)}</span>
            </div>
            <ul className="divide-y divide-border">
              {list.map(c => (
                <li key={c.id} className="py-3">
                  <Link href={`/dashboard/cuentas/${c.id}`} className="block space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-sm font-medium text-foreground">
                        {c.name} <span className="text-xs font-normal text-muted-foreground">{bankOf(c.id)}</span>
                      </span>
                      <span className={cn('shrink-0 text-sm font-bold tabular-nums', tone(c.change))}>{signed(c.change)}</span>
                    </div>
                    {bar(c.start, 'var(--muted-foreground)', '1 ene')}
                    {bar(c.now, color(c.group), 'Hoy')}
                    {c.contributed !== null && (
                      <p className="text-[11px] text-muted-foreground">
                        Aportado {signed(c.contributed)} · Rendimiento{' '}
                        <span className={cn('font-semibold', tone(c.change - c.contributed))}>{signed(c.change - c.contributed)}</span>
                        {c.estimatedUntil && <> · inicio estimado (primer valor apuntado el {shortDate(c.estimatedUntil)})</>}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        El saldo de enero se calcula a partir de tus movimientos y, en inversión, de los valores apuntados.
        No incluye cuentas canceladas.
      </p>
    </section>
  );
}
