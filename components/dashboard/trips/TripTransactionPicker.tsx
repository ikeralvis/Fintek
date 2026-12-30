'use client';

import { useMemo, useState } from 'react';
import { format, parseISO, addDays, subDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { Check, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { fold } from '@/lib/countries';
import { tripDateRange, tripSpend, type Trip, type TripLinks, type TripTx } from '@/lib/trips';
import { cn, formatCurrency } from '@/lib/utils';
import { Segmented, plural } from './shared';

type Category = { id: string; name: string; icon?: string };
type Scope = 'dates' | 'near' | 'all';

type Props = {
  trip: Trip;
  trips: Trip[];
  links: TripLinks;
  transactions: TripTx[];
  categories: Category[];
  accounts: { id: string; name: string }[];
  /** Ids marcados de más al abrir (la propuesta por fechas de un viaje recién creado). */
  preselect: string[];
  onClose: () => void;
  onSave: (add: string[], remove: string[]) => Promise<string | null>;
};

const PAGE = 100;
/** Vuelos y hoteles se suelen pagar antes: "Cercanos" mira dos meses atrás. */
const NEAR_BEFORE = 60;
const NEAR_AFTER = 15;

export default function TripTransactionPicker({ trip, trips, links, transactions, categories, accounts, preselect, onClose, onSave }: Props) {
  const original = useMemo(() => new Set(transactions.filter(t => links.get(t.id) === trip.id).map(t => t.id)), [transactions, links, trip.id]);
  const [selected, setSelected] = useState(() => new Set([...original, ...preselect]));
  const [scope, setScope] = useState<Scope>('dates');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [saving, setSaving] = useState(false);

  const catById = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const accById = useMemo(() => new Map(accounts.map(a => [a.id, a.name])), [accounts]);
  const tripName = useMemo(() => new Map(trips.map(t => [t.id, t.name])), [trips]);

  const list = useMemo(() => {
    const q = fold(query);
    const from = scope === 'dates' ? trip.start_date : format(subDays(parseISO(trip.start_date), NEAR_BEFORE), 'yyyy-MM-dd');
    const to = scope === 'dates' ? trip.end_date : format(addDays(parseISO(trip.end_date), NEAR_AFTER), 'yyyy-MM-dd');
    return transactions
      .filter(t => {
        // Buscando se mira en todo: quien busca "Ryanair" no quiere acertar antes el filtro.
        if (!q) return scope === 'all' || (t.transaction_date >= from && t.transaction_date <= to);
        const cat = t.category_id ? catById.get(t.category_id)?.name : '';
        return fold(`${t.description ?? ''} ${cat ?? ''} ${Number(t.amount).toFixed(2).replace('.', ',')}`).includes(q);
      })
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || a.id.localeCompare(b.id));
  }, [transactions, scope, query, trip, catById]);

  const add = [...selected].filter(id => !original.has(id));
  const remove = [...original].filter(id => !selected.has(id));
  // La misma cuenta que verá en el viaje al guardar.
  const total = useMemo(() => tripSpend(transactions.filter(t => selected.has(t.id))).total, [transactions, selected]);

  const toggle = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const allShown = list.length > 0 && list.every(t => selected.has(t.id));
  const toggleAll = () => setSelected(prev => {
    const next = new Set(prev);
    for (const t of list) if (allShown) next.delete(t.id); else next.add(t.id);
    return next;
  });

  const save = async () => {
    if (!add.length && !remove.length) return onClose();
    setSaving(true);
    const error = await onSave(add, remove);
    setSaving(false);
    if (error) toast.error(error);
    else onClose();
  };

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[min(92dvh,calc(var(--vvh,100dvh)-0.5rem))] max-h-none flex-col gap-0 overflow-hidden p-0 sm:h-[min(80dvh,44rem)]"
        onOpenAutoFocus={e => e.preventDefault()}
      >
        <div className="space-y-3 border-b border-border p-4">
          <div className="pr-8">
            <DialogTitle className="text-base">Movimientos de {trip.name}</DialogTitle>
            <p className="mt-1 text-xs text-muted-foreground">{tripDateRange(trip)}</p>
          </div>
          <label className="flex items-center gap-2 rounded-xl bg-muted px-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={e => { setQuery(e.target.value); setLimit(PAGE); }}
              placeholder="Buscar en todos"
              aria-label="Buscar movimientos"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
            />
          </label>
          <Segmented
            label="Qué movimientos ver"
            value={scope}
            onChange={s => { setScope(s); setLimit(PAGE); }}
            options={[{ value: 'dates', label: 'Sus fechas' }, { value: 'near', label: 'Cercanos' }, { value: 'all', label: 'Todos' }]}
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{plural(list.length, 'movimiento', 'movimientos')}</span>
            {list.length > 0 && (
              <button type="button" onClick={toggleAll} className="min-h-8 font-semibold text-foreground">
                {allShown ? 'Desmarcar todos' : 'Marcar todos'}
              </button>
            )}
          </div>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain">
          {list.slice(0, limit).map(t => {
            const cat = t.category_id ? catById.get(t.category_id) : undefined;
            const checked = selected.has(t.id);
            const other = links.get(t.id) && links.get(t.id) !== trip.id ? tripName.get(links.get(t.id)!) : null;
            return (
              <li key={t.id}>
                <button type="button" role="checkbox" aria-checked={checked} onClick={() => toggle(t.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60">
                  <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors', checked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40')}>
                    {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                  <CategoryIcon name={cat?.icon} className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{t.description || cat?.name || 'Movimiento'}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {format(parseISO(t.transaction_date), 'd MMM yyyy', { locale: es })} · {accById.get(t.account_id ?? '') ?? 'Cuenta'}
                      {other && <span className="font-semibold"> · ahora en {other}</span>}
                    </span>
                  </span>
                  <span className={cn('text-sm font-semibold tabular-nums', t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
                    {t.type === 'income' ? '+' : ''}{formatCurrency(Number(t.amount))}
                  </span>
                </button>
              </li>
            );
          })}
          {list.length === 0 && (
            <li className="px-6 py-10 text-center text-sm text-muted-foreground">
              {query ? 'Nada coincide con la búsqueda.' : 'No hay movimientos en estas fechas. Prueba en Cercanos o Todos.'}
            </li>
          )}
          {list.length > limit && (
            <li className="p-3 text-center">
              <button type="button" onClick={() => setLimit(l => l + PAGE)} className="min-h-10 rounded-xl bg-muted px-4 text-sm font-semibold text-foreground">Ver más</button>
            </li>
          )}
        </ul>

        <div className="border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="h-12 w-full rounded-xl bg-primary text-sm font-semibold tabular-nums text-primary-foreground transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none"
          >
            {saving ? 'Guardando…' : `Guardar · ${plural(selected.size, 'movimiento', 'movimientos')} · ${formatCurrency(total)}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
