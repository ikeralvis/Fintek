'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, ChevronRight, Plus, Repeat, Smartphone, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import { normalizeText, type Preferences } from '@/lib/preferences';
import { usePreferences } from '@/lib/usePreferences';
import { cn } from '@/lib/utils';

type Category = { id: string; name: string };

const FIELD = 'min-w-0 rounded-xl border border-border bg-muted/60 px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring';

const LINKS = [
  { href: '/dashboard/suscripciones', label: 'Pagos automáticos', hint: 'Suscripciones, recibos y aportaciones que se apuntan solos', icon: Repeat },
  { href: '/dashboard/configuracion?seccion=shortcuts', label: 'Atajos de Apple Pay', hint: 'Los pagos con el móvil llegan como pendientes', icon: Smartphone },
  { href: '/dashboard/configuracion?seccion=notifications', label: 'Notificaciones', hint: 'Presupuestos, cobros e inversiones', icon: Bell },
];

function Card({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function PreferencesSettings({ categories }: { categories: Category[] }) {
  const { preferences, status, save } = usePreferences();
  const [contains, setContains] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [word, setWord] = useState('');
  const disabled = status !== 'ready';
  const { rules, internalMoves: moves } = preferences;

  const update = async (next: Preferences) => {
    if (!(await save(next))) toast.error('No se ha podido guardar');
  };
  const setMoves = (patch: Partial<Preferences['internalMoves']>) => update({ ...preferences, internalMoves: { ...moves, ...patch } });

  const addRule = (e: React.FormEvent) => {
    e.preventDefault();
    const text = contains.trim();
    if (!text || !categoryId) return;
    const others = rules.filter(r => normalizeText(r.contains) !== normalizeText(text));
    void update({ ...preferences, rules: [...others, { contains: text, categoryId }] });
    setContains('');
    setCategoryId('');
  };

  const addWord = (e: React.FormEvent) => {
    e.preventDefault();
    const text = word.trim();
    if (!text) return;
    if (!moves.excludedWords.some(w => normalizeText(w) === normalizeText(text))) void setMoves({ excludedWords: [...moves.excludedWords, text] });
    setWord('');
  };

  const toggleCategory = (id: string) => setMoves({
    excludedCategoryIds: moves.excludedCategoryIds.includes(id)
      ? moves.excludedCategoryIds.filter(x => x !== id)
      : [...moves.excludedCategoryIds, id],
  });

  return (
    <div className="space-y-5">
      {(status === 'missing' || status === 'error') && (
        <p role="alert" className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
          {status === 'missing'
            ? 'Falta preparar la base de datos: ejecuta sql/user_preferences.sql en Supabase. Mientras, se usan los valores de serie.'
            : 'No se han podido cargar tus preferencias. Recarga la página.'}
        </p>
      )}

      <Card
        title="Sugerir categoría"
        hint="Al escribir un concepto, importar un extracto o revisar pendientes"
        action={<Switch label="Sugerir categoría" disabled={disabled} checked={preferences.suggestions.autoCategory} onChange={autoCategory => update({ ...preferences, suggestions: { autoCategory } })} />}
      />

      <Card title="Mis reglas" hint="Si el concepto contiene un texto, se usa la categoría que digas">
        {rules.length > 0 && (
          <ul className="divide-y divide-border">
            {rules.map(r => (
              <li key={r.contains} className="flex items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium text-foreground">{r.contains}</span>
                <span className="truncate text-muted-foreground">{categories.find(c => c.id === r.categoryId)?.name ?? 'Categoría borrada'}</span>
                <button type="button" disabled={disabled} aria-label={`Borrar la regla ${r.contains}`} onClick={() => update({ ...preferences, rules: rules.filter(x => x !== r) })} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addRule} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input aria-label="Texto del concepto" value={contains} maxLength={60} onChange={e => setContains(e.target.value)} placeholder="Ej: gasolinera" className={cn(FIELD, 'col-span-2 sm:col-span-1')} />
          <select aria-label="Categoría de la regla" value={categoryId} onChange={e => setCategoryId(e.target.value)} className={FIELD}>
            <option value="">Categoría…</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="submit" disabled={disabled || !contains.trim() || !categoryId} aria-label="Añadir regla" className="flex w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50">
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </Card>

      <Card
        title="Avisar de posibles traspasos"
        hint="En Estadísticas, gastos que parecen dinero movido entre tus cuentas"
        action={<Switch label="Avisar de posibles traspasos" disabled={disabled} checked={moves.enabled} onChange={enabled => setMoves({ enabled })} />}
      >
        {moves.enabled && (
          <fieldset disabled={disabled} className="min-w-0 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Días de margen entre la salida y la entrada</p>
              <Segmented
                label="Días de margen"
                value={String(moves.dayMargin)}
                onChange={v => setMoves({ dayMargin: Number(v) })}
                options={['0', '1', '2', '3', '5'].map(v => ({ value: v, label: v }))}
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">No avisar si el concepto contiene</p>
              {moves.excludedWords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {moves.excludedWords.map(w => (
                    <button key={w} type="button" aria-label={`Quitar ${w}`} onClick={() => setMoves({ excludedWords: moves.excludedWords.filter(x => x !== w) })} className="flex min-h-8 items-center gap-1 rounded-lg bg-muted px-2.5 text-xs font-medium text-foreground">
                      {w} <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={addWord} className="flex gap-2">
                <input aria-label="Palabra a ignorar" value={word} maxLength={60} onChange={e => setWord(e.target.value)} placeholder="Ej: alquiler" className={cn(FIELD, 'flex-1')} />
                <button type="submit" disabled={!word.trim()} aria-label="Añadir palabra" className="flex w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground disabled:opacity-50">
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">No avisar en estas categorías</p>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(c => {
                  const on = moves.excludedCategoryIds.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => toggleCategory(c.id)} className={cn('min-h-8 rounded-lg border px-2.5 text-xs font-medium', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground')}>
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </fieldset>
        )}
      </Card>

      <Card title="Recomendaciones" hint="Consejos sobre tu gasto y resumen mensual. Todavía no disponible." />

      <nav aria-label="Automatismos y avisos" className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card">
        {LINKS.map(({ href, label, hint, icon: Icon }) => (
          <Link key={href} href={href} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
              <span className="block truncate text-xs text-muted-foreground">{hint}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
