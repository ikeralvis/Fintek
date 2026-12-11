'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useDashboard } from '@/lib/DashboardContext';
import { matchCategoryFromText } from '@/lib/transactionSuggestions';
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

const input = 'w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground';

function PendingCard({ item, onDone }: { item: Pending; onDone: (id: string) => void }) {
  const { accounts, categories, refreshData } = useDashboard();
  const [amount, setAmount] = useState(item.amount === null ? '' : Number(item.amount).toFixed(2).replace('.', ','));
  const [description, setDescription] = useState(item.description);
  const [date, setDate] = useState(item.transaction_date);
  const [accountId, setAccountId] = useState(item.account_id ?? '');
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const guessedName = guessCategoryName(description);
  const suggested = (guessedName && findCategoryIdByName(categories, guessedName))
    || matchCategoryFromText(description, categories)?.id || '';
  const categoryId = chosenCategory ?? suggested;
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
    <li className="bg-card rounded-2xl border border-border p-4 space-y-2.5">
      <div className="flex gap-2">
        <input aria-label="Concepto" value={description} onChange={e => setDescription(e.target.value)} className={input} />
        <input
          aria-label="Importe en euros"
          inputMode="decimal"
          placeholder="Importe"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          className={`${input} !w-28 text-right font-semibold tabular-nums ${value ? '' : 'border-amber-500/50'}`}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Cuenta" value={accountId} onChange={e => setAccountId(e.target.value)} className={input}>
          <option value="">Cuenta...</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select aria-label="Categoría" value={categoryId} onChange={e => setChosenCategory(e.target.value)} className={input}>
          <option value="">Sin categoría</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input aria-label="Fecha" type="date" value={date} onChange={e => setDate(e.target.value)} className={input} />
        <p className="self-center truncate text-xs text-muted-foreground">{item.card}</p>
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
          className="rounded-xl border border-border px-4 text-muted-foreground"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
}

export default function PendingPayments() {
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
        <ul className="space-y-3">
          {items?.map(item => (
            <PendingCard key={item.id} item={item} onDone={id => setItems(prev => prev?.filter(i => i.id !== id) ?? [])} />
          ))}
        </ul>
      </div>
    </div>
  );
}
