'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, ChevronRight, CreditCard, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useDashboard } from '@/lib/DashboardContext';
import { AccountPickerSheet, BankLogo } from '@/components/ui/account-picker-sheet';
import { CategoryPickerSheet } from '@/components/ui/category-picker-sheet';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { cn, formatCurrency } from '@/lib/utils';
import { categoryFromRules, suggestCategoryId } from '@/lib/preferences';
import { usePreferences } from '@/lib/usePreferences';
import { findCategoryIdByName, guessCategoryName } from '@/lib/utils/importCategorization';
import { parseAmount } from '@/lib/utils/importParsing';

type Pending = {
  id: string;
  account_id: string | null;
  amount: number | null;
  description: string;
  transaction_date: string;
  card: string | null;
};

function PendingCard({ item, onDone, onAccountChange }: {
  item: Pending;
  onDone: (id: string) => void;
  onAccountChange: (id: string, accountId: string) => void;
}) {
  const { accounts, categories, refreshData } = useDashboard();
  const [amount, setAmount] = useState(item.amount === null ? '' : Number(item.amount).toFixed(2).replace('.', ','));
  const [description, setDescription] = useState(item.description);
  const [date, setDate] = useState(item.transaction_date);
  const [chosenAccount, setChosenAccount] = useState(item.account_id ?? '');
  const [pickingCategory, setPickingCategory] = useState(false);
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { preferences } = usePreferences();
  const guessedName = guessCategoryName(description);
  const suggested = !preferences.suggestions.autoCategory ? '' : categoryFromRules(description, preferences.rules, categories)
    || (guessedName && findCategoryIdByName(categories, guessedName))
    || suggestCategoryId(description, categories, preferences) || '';
  const categoryId = chosenCategory ?? suggested;
  const category = categories.find(c => c.id === categoryId);
  // Una cuenta borrada o archivada no se ve en la lista: hay que elegir otra, no confirmar a ciegas.
  const account = accounts.find(a => a.id === chosenAccount);
  const accountId = account?.id ?? '';
  const color = account?.banks?.color;
  const value = parseAmount(amount);
  const ready = !!accountId && !!date && value !== null && value > 0;

  const confirm = async () => {
    setBusy(true);
    const { error } = await createClient().rpc('confirm_pending_transaction', {
      p_id: item.id,
      p_account_id: accountId,
      p_category_id: categoryId || null,
      p_amount: value,
      p_date: date,
      p_description: description,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Gasto apuntado');
    onDone(item.id);
    refreshData().catch(() => { /* se verá al recargar */ });
  };

  const discard = async () => {
    setBusy(true);
    const { error } = await createClient().from('pending_transactions').update({ status: 'discarded' }).eq('id', item.id);
    setBusy(false);
    if (error) {
      toast.error('No se pudo descartar');
      return;
    }
    onDone(item.id);
  };

  return (
    <li className="overflow-hidden rounded-3xl border border-border bg-card">
      {/* Cabecera con la identidad de la cuenta: logo y color del banco. */}
      <div
        className={cn('flex items-center gap-3 border-b border-border px-4 py-3', !account && 'bg-amber-500/10')}
        style={color ? { backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)` } : undefined}
      >
        <BankLogo account={account} size="lg" />
        <div className="flex-1 min-w-0">
          <p className="truncate text-base font-bold text-foreground">{account?.name ?? 'Sin cuenta'}</p>
          <p className="truncate text-xs text-muted-foreground">
            {account ? account.banks?.name ?? 'Sin banco' : 'Elige con qué cuenta pagaste'}
          </p>
          {item.card && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CreditCard className="w-3 h-3 shrink-0" />
              <span className="truncate">{item.card}</span>
            </p>
          )}
        </div>
      </div>

      <div className="space-y-3 p-4">
        <div className="flex items-baseline justify-center gap-1">
          <input
            aria-label="Importe en euros"
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            size={1}
            style={{ fontSize: '2.25rem', width: `${Math.max(amount.length, 4)}ch` }} // inline: la regla anti-zoom de iOS fija 16px en los inputs
            className="min-w-0 max-w-full bg-transparent text-right font-bold tabular-nums text-foreground outline-none placeholder:text-muted-foreground/50"
          />
          <span className="text-2xl font-bold text-muted-foreground">€</span>
        </div>
        {!(value && value > 0) && (
          <p className="text-center text-xs font-medium text-amber-700 dark:text-amber-400">El atajo no envió el importe: escríbelo.</p>
        )}

        <div className="overflow-hidden rounded-2xl border border-border divide-y divide-border">
          <label className="w-full flex items-center justify-between gap-3 px-3.5 py-3">
            <span className="text-sm text-muted-foreground shrink-0">Concepto</span>
            <input
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-right text-sm font-semibold text-foreground outline-none"
            />
          </label>
          <AccountPickerSheet
            accounts={accounts}
            value={accountId}
            onValueChange={id => { setChosenAccount(id); onAccountChange(item.id, id); }}
            label="Cuenta"
            placeholder="Elegir cuenta"
          />
          <button type="button" onClick={() => setPickingCategory(true)} className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-muted/60 transition-colors">
            <span className="text-sm text-muted-foreground shrink-0">Categoría</span>
            <span className="flex items-center gap-2 min-w-0">
              {category ? (
                <>
                  <span
                    className="flex w-6 h-6 shrink-0 items-center justify-center rounded-md"
                    style={{ backgroundColor: category.color ? `${category.color}26` : 'var(--muted)' }}
                  >
                    <CategoryIcon name={category.icon} className="w-3.5 h-3.5" style={{ color: category.color || 'var(--muted-foreground)' }} />
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">{category.name}</span>
                </>
              ) : (
                <span className="text-sm text-muted-foreground">Sin categoría</span>
              )}
              <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
            </span>
          </button>
          <label className="w-full flex items-center justify-between gap-3 px-3.5 py-3">
            <span className="text-sm text-muted-foreground shrink-0">Fecha</span>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="bg-transparent text-right text-sm font-semibold text-foreground outline-none"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <button
            onClick={confirm}
            disabled={busy || !ready}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Confirmar
          </button>
          <button
            onClick={discard}
            disabled={busy}
            aria-label="Descartar"
            className="rounded-xl border border-border px-4 text-muted-foreground hover:text-rose-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <CategoryPickerSheet
        open={pickingCategory}
        onClose={() => setPickingCategory(false)}
        categories={categories}
        selectedId={categoryId}
        onSelect={setChosenCategory}
      />
    </li>
  );
}

export default function PendingPayments() {
  const { accounts } = useDashboard();
  const [filter, setFilter] = useState<string | null>(null);
  const [items, setItems] = useState<Pending[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from('pending_transactions')
      .select('id, account_id, amount, description, transaction_date, card')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(200);
    setFailed(!!error);
    setItems(data ?? []);
  }, []);

  // Al volver a la app puede haber llegado un pago nuevo.
  useEffect(() => {
    Promise.resolve().then(load);
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const accountKey = (item: Pending) => accounts.find(a => a.id === item.account_id)?.id ?? '';
  const keys = [...new Set((items ?? []).map(accountKey))];
  // Si se confirma el último de la cuenta filtrada, se vuelve a ver todo.
  const active = filter !== null && keys.includes(filter) ? filter : null;
  const visible = (items ?? []).filter(i => active === null || accountKey(i) === active);
  const total = visible.reduce((sum, i) => sum + Number(i.amount ?? 0), 0);
  const chip = (selected: boolean) => cn(
    'flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-xs font-semibold transition-colors',
    selected ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground',
  );

  return (
    <div className="min-h-screen bg-background pb-32 md:pb-8">
      <div className="max-w-xl mx-auto px-5 py-6 space-y-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" aria-label="Volver" className="p-2 -ml-2 rounded-xl hover:bg-muted">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">Pagos pendientes</h1>
        </div>

        {items === null && <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />}
        {failed && <p role="alert" className="text-sm text-muted-foreground">No se pudieron cargar los pendientes.</p>}
        {!failed && items?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No hay nada pendiente. El atajo de Apple Pay se configura en{' '}
            <Link href="/dashboard/configuracion" className="underline">Configuración → Atajos</Link>.
          </p>
        )}
        {keys.length > 1 && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-hide" role="group" aria-label="Filtrar por cuenta">
            <button type="button" aria-pressed={active === null} onClick={() => setFilter(null)} className={cn(chip(active === null), 'pl-3')}>
              Todas · {items?.length}
            </button>
            {keys.map(key => {
              const account = accounts.find(a => a.id === key);
              return (
                <button key={key} type="button" aria-pressed={active === key} onClick={() => setFilter(key)} className={chip(active === key)}>
                  <BankLogo account={account} size="sm" />
                  {account?.name ?? 'Sin cuenta'} · {items?.filter(i => accountKey(i) === key).length}
                </button>
              );
            })}
          </div>
        )}

        {visible.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {visible.length === 1 ? '1 pago' : `${visible.length} pagos`} por confirmar ·{' '}
            <span className="font-semibold tabular-nums text-foreground">{formatCurrency(total)}</span>
          </p>
        )}

        <ul className="space-y-4">
          {visible.map(item => (
            <PendingCard
              key={item.id}
              item={item}
              onDone={id => setItems(prev => prev?.filter(i => i.id !== id) ?? [])}
              onAccountChange={(id, account_id) => { setFilter(null); setItems(prev => prev?.map(i => i.id === id ? { ...i, account_id } : i) ?? []); }}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
