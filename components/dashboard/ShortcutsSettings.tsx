'use client';

import { confirmAction } from '@/components/ui/confirm-dialog';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Loader2, Plus, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { createShortcutToken } from '@/lib/actions/shortcuts';
import { useDashboard } from '@/lib/DashboardContext';
import PayCard from './shortcuts/PayCard';
import CopyRow from './shortcuts/CopyRow';
import CardDialog, { type CardDraft } from './shortcuts/CardDialog';

type Token = {
  id: string;
  name: string;
  color: string;
  account_id: string | null;
  last_used_at: string | null;
};

const day = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const STEPS = [
  <>Abre <strong>Atajos</strong> → Automatización → <strong>+</strong> → <strong>Transacción</strong> (o «Wallet»).</>,
  <>Elige solo esa tarjeta y marca <strong>Ejecutar inmediatamente</strong>.</>,
  <>Añade la acción <strong>Obtener contenido de URL</strong> y pega la dirección.</>,
  <>Método <strong>POST</strong>. Cabecera <code>Authorization</code> con el token de esa tarjeta.</>,
  <>Cuerpo <strong>JSON</strong> con tres campos de texto: <code>amount</code> = Importe, <code>merchant</code> = Comerciante y <code>card</code> = Tarjeta (de «Entrada del atajo»).</>,
  <>Activa las notificaciones en Fintek para que te avise con cada pago.</>,
];

export default function ShortcutsSettings() {
  const { accounts } = useDashboard();
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [missingSql, setMissingSql] = useState(false);
  /** 'new' o el token que se está editando. */
  const [editing, setEditing] = useState<Token | 'new' | null>(null);
  // Esta pestaña solo se pinta en el navegador (al pulsarla), así que `window` ya existe.
  const [url] = useState(() => typeof window === 'undefined' ? '' : `${window.location.origin}/api/shortcuts/payment`);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from('api_tokens')
      .select('id, name, color, account_id, last_used_at')
      .order('created_at');
    setMissingSql(!!error);
    setTokens(data ?? []);
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const save = async (draft: CardDraft) => {
    if (editing === 'new') {
      const result = await createShortcutToken(draft.name, draft.accountId, draft.color);
      if (result.error || !result.token) return { error: result.error || 'No se pudo crear el token' };
      load();
      return { token: result.token };
    }
    const { error } = await createClient()
      .from('api_tokens')
      .update({ name: draft.name, account_id: draft.accountId, color: draft.color })
      .eq('id', editing!.id);
    if (error) return { error: 'No se pudo guardar la tarjeta' };
    load();
    return {};
  };

  const revoke = async (token: Token) => {
    if (!(await confirmAction({ title: '¿Revocar el token?', description: `El atajo «${token.name}» dejará de funcionar.`, confirmLabel: 'Revocar' }))) return;
    const { error } = await createClient().from('api_tokens').delete().eq('id', token.id);
    if (error) {
      toast.error('No se pudo revocar');
      return;
    }
    setEditing(null);
    load();
  };

  return (
    <div className="space-y-4">
      <section className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-5">
        <span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Smartphone className="w-5 h-5 text-primary" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">Apuntar pagos con Apple Pay</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Crea una tarjeta (con su token y su atajo) por cada tarjeta que uses. Cada pago llega como{' '}
            <Link href="/dashboard/pendientes" className="underline">pendiente</Link> y no cuenta hasta que lo confirmas.
          </p>
        </div>
      </section>

      {missingSql ? (
        <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-medium text-amber-700 dark:text-amber-400">
          Falta ejecutar en Supabase sql/shortcut_token_cards.sql (y los dos anteriores del atajo).
        </p>
      ) : tokens === null ? (
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tokens.map(token => (
              <li key={token.id}>
                <button
                  type="button"
                  onClick={() => setEditing(token)}
                  aria-label={`Editar ${token.name}`}
                  className="block w-full rounded-2xl transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none"
                >
                  <PayCard
                    name={token.name}
                    color={token.color}
                    account={accounts.find(a => a.id === token.account_id)}
                    footnote={token.last_used_at ? `Último pago: ${day(token.last_used_at)}` : 'Aún sin usar'}
                  />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setEditing('new')}
                className="flex aspect-[1.586] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-muted-foreground/40 text-sm font-semibold text-foreground hover:bg-muted/60 transition-colors"
              >
                <Plus className="w-5 h-5" />
                {tokens.length ? 'Añadir otra tarjeta' : 'Añadir tarjeta'}
              </button>
            </li>
          </ul>

          {editing && (
            <CardDialog
              initial={editing === 'new' ? undefined : { name: editing.name, color: editing.color, accountId: accounts.some(a => a.id === editing.account_id) ? editing.account_id! : '' }}
              accounts={accounts}
              url={url}
              onClose={() => setEditing(null)}
              onSave={save}
              onRevoke={editing === 'new' ? undefined : () => revoke(editing)}
            />
          )}

          <details className="group rounded-2xl border border-border/60 bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-semibold text-foreground">
              Cómo montar el atajo
              <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-4 border-t border-border/60 p-4">
              <CopyRow label="Dirección (URL)" value={url} />
              <ol className="space-y-3">
                {STEPS.map((step, i) => (
                  <li key={i} className="flex gap-3 text-xs text-muted-foreground">
                    <span className="flex w-5 h-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">{i + 1}</span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
