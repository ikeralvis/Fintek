'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Copy, KeyRound, Loader2, Plus, Smartphone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { createShortcutToken } from '@/lib/actions/shortcuts';
import { useDashboard } from '@/lib/DashboardContext';
import { AccountPickerSheet, BankLogo } from '@/components/ui/account-picker-sheet';

type Token = {
  id: string;
  name: string;
  account_id: string | null;
  created_at: string;
  last_used_at: string | null;
};

const day = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const STEPS = [
  <>Abre <strong>Atajos</strong> → Automatización → <strong>+</strong> → <strong>Transacción</strong> (o «Wallet»).</>,
  <>Elige las tarjetas de esa cuenta y marca <strong>Ejecutar inmediatamente</strong>.</>,
  <>Añade la acción <strong>Obtener contenido de URL</strong> y pega la dirección.</>,
  <>Método <strong>POST</strong>. Cabecera <code>Authorization</code> con el valor de ese atajo.</>,
  <>Cuerpo <strong>JSON</strong> con tres campos de texto: <code>amount</code> = Importe, <code>merchant</code> = Comerciante y <code>card</code> = Tarjeta (de «Entrada del atajo»).</>,
  <>Activa las notificaciones en Fintek para que te avise con cada pago.</>,
];

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => { setCopied(true); toast.success('Copiado'); setTimeout(() => setCopied(false), 2000); },
      () => toast.error('No se pudo copiar'),
    );

  return (
    <div>
      <p className="text-[11px] font-semibold text-muted-foreground mb-1">{label}</p>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${label}`}
        className="w-full flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left hover:bg-muted transition-colors"
      >
        <code className="flex-1 min-w-0 break-all text-xs text-foreground">{value}</code>
        {copied ? <Check className="w-4 h-4 shrink-0 text-primary" /> : <Copy className="w-4 h-4 shrink-0 text-muted-foreground" />}
      </button>
    </div>
  );
}

export default function ShortcutsSettings() {
  const { accounts } = useDashboard();
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [missingSql, setMissingSql] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [created, setCreated] = useState<{ name: string; token: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Esta pestaña solo se pinta en el navegador (al pulsarla), así que `window` ya existe.
  const [url] = useState(() => typeof window === 'undefined' ? '' : `${window.location.origin}/api/shortcuts/payment`);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from('api_tokens')
      .select('id, name, account_id, created_at, last_used_at')
      .order('created_at');
    setMissingSql(!!error);
    setTokens(data ?? []);
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const formOpen = creating || tokens?.length === 0;

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await createShortcutToken(name, accountId);
    setBusy(false);
    if (result.error || !result.token) {
      toast.error(result.error || 'No se pudo crear el token');
      return;
    }
    setCreated({ name: name.trim(), token: result.token });
    setName('');
    setAccountId('');
    setCreating(false);
    load();
  };

  const revoke = async (token: Token) => {
    if (!window.confirm(`El atajo «${token.name}» dejará de funcionar. ¿Revocar su token?`)) return;
    const { error } = await createClient().from('api_tokens').delete().eq('id', token.id);
    if (error) {
      toast.error('No se pudo revocar');
      return;
    }
    setCreated(null);
    load();
  };

  const changeAccount = async (id: string, account: string) => {
    const { error } = await createClient().from('api_tokens').update({ account_id: account }).eq('id', id);
    if (error) {
      toast.error('No se pudo cambiar la cuenta');
      return;
    }
    toast.success('Cuenta cambiada');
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
            Crea un atajo por cada cuenta o tarjeta. Cada pago llega como{' '}
            <Link href="/dashboard/pendientes" className="underline">pendiente</Link> y no cuenta hasta que lo confirmas.
          </p>
        </div>
      </section>

      {missingSql ? (
        <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-medium text-amber-700 dark:text-amber-400">
          Falta ejecutar en Supabase sql/import_and_payment_inbox.sql y sql/shortcut_multiple_tokens.sql.
        </p>
      ) : tokens === null ? (
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
      ) : (
        <>
          {created && (
            <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">«{created.name}» listo</h3>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Copia el token ahora: no se vuelve a mostrar.
                </p>
              </div>
              <CopyRow label="Dirección (URL)" value={url} />
              <CopyRow label="Cabecera Authorization" value={`Bearer ${created.token}`} />
              <button type="button" onClick={() => setCreated(null)} className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground">
                Ya lo he copiado
              </button>
            </section>
          )}

          {tokens.length > 0 && (
            <ul className="space-y-3">
              {tokens.map(token => {
                const account = accounts.find(a => a.id === token.account_id);
                return (
                  <li key={token.id} className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                    <div className="flex items-center gap-3 p-4">
                      <BankLogo account={account} size="lg" />
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{token.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {token.last_used_at ? `Último pago: ${day(token.last_used_at)}` : 'Aún sin usar'} · creado el {day(token.created_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => revoke(token)}
                        aria-label={`Revocar ${token.name}`}
                        className="rounded-xl p-2.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <AccountPickerSheet
                      accounts={accounts}
                      value={account?.id ?? ''}
                      onValueChange={id => changeAccount(token.id, id)}
                      label="Paga desde"
                      placeholder="Elegir cuenta"
                      className="border-t border-border/60 px-4"
                    />
                  </li>
                );
              })}
            </ul>
          )}

          {formOpen ? (
            <form onSubmit={create} className="space-y-4 rounded-2xl border border-border/60 bg-card p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <KeyRound className="w-4 h-4 text-muted-foreground" />
                Nuevo token
              </h3>
              <label className="block">
                <span className="text-[11px] font-semibold text-muted-foreground">Nombre</span>
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  maxLength={40}
                  placeholder="Ej. Tarjeta del iPhone"
                  className="mt-1 w-full rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                />
              </label>
              <div className="overflow-hidden rounded-xl border border-border">
                <AccountPickerSheet
                  accounts={accounts}
                  value={accountId}
                  onValueChange={setAccountId}
                  label="Cuenta con la que pagas"
                  placeholder="Elegir cuenta"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy || !name.trim() || !accountId}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Crear token
                </button>
                {tokens.length > 0 && (
                  <button type="button" onClick={() => setCreating(false)} className="rounded-xl border border-border px-4 text-sm font-semibold text-muted-foreground">
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-4 text-sm font-semibold text-foreground hover:bg-muted/60 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Crear otro token
            </button>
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
