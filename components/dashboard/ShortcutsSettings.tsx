'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, Loader2, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { createShortcutToken } from '@/lib/actions/shortcuts';
import { useDashboard } from '@/lib/DashboardContext';

type Status = { created_at: string; last_used_at: string | null; account_id: string | null } | null;

const day = (iso: string) => new Date(iso).toLocaleDateString('es-ES');

export default function ShortcutsSettings() {
  const { accounts } = useDashboard();
  const [status, setStatus] = useState<Status>(null);
  const [missingSql, setMissingSql] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  // Esta pestaña solo se pinta en el navegador (al pulsarla), así que `window` ya existe.
  const [url] = useState(() => typeof window === 'undefined' ? '' : `${window.location.origin}/api/shortcuts/payment`);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from('api_tokens')
      .select('created_at, last_used_at, account_id')
      .maybeSingle();
    setMissingSql(!!error);
    setStatus(data);
    if (data?.account_id) setAccountId(data.account_id);
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const selected = accountId || accounts[0]?.id || '';

  const generate = async () => {
    if (status && !window.confirm('El token anterior dejará de funcionar. ¿Crear uno nuevo?')) return;
    setLoading(true);
    const result = await createShortcutToken(selected);
    setLoading(false);
    if (result.error || !result.token) {
      toast.error(result.error || 'No se pudo crear el token');
      return;
    }
    setToken(result.token);
    load();
  };

  const revoke = async () => {
    if (!window.confirm('El atajo dejará de funcionar. ¿Revocar el token?')) return;
    const { error } = await createClient().from('api_tokens').delete().not('id', 'is', null);
    if (error) {
      toast.error('No se pudo revocar');
      return;
    }
    setToken('');
    setStatus(null);
  };

  const changeAccount = async (id: string) => {
    setAccountId(id);
    if (!status) return;
    const { error } = await createClient().from('api_tokens').update({ account_id: id }).not('id', 'is', null);
    if (error) toast.error('No se pudo cambiar la cuenta');
  };

  const copy = (value: string) =>
    navigator.clipboard.writeText(value).then(() => toast.success('Copiado'), () => toast.error('No se pudo copiar'));

  const copyRow = (label: string, value: string) => (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">{label}</p>
      <button
        onClick={() => copy(value)}
        className="w-full flex items-center gap-2 rounded-xl border border-border bg-muted px-3 py-2.5 text-left"
      >
        <code className="flex-1 min-w-0 break-all text-xs text-foreground">{value}</code>
        <Copy className="w-4 h-4 shrink-0 text-muted-foreground" />
      </button>
    </div>
  );

  return (
    <section className="bg-card rounded-2xl border border-border/60 p-5 space-y-5">
      <div className="flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-semibold text-foreground">Apuntar pagos con Apple Pay</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Un atajo del iPhone envía cada pago a Fintek. Queda como{' '}
            <Link href="/dashboard/pendientes" className="underline">pendiente</Link> y no cuenta hasta que lo confirmas.
          </p>
        </div>
      </div>

      {missingSql ? (
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          Falta ejecutar sql/import_and_payment_inbox.sql en Supabase.
        </p>
      ) : (
        <>
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Cuenta con la que pagas</span>
            <select
              value={selected}
              onChange={e => changeAccount(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground"
            >
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>

          {status && (
            <p className="text-xs text-muted-foreground">
              Token creado el {day(status.created_at)} ·{' '}
              {status.last_used_at ? `usado por última vez el ${day(status.last_used_at)}` : 'aún sin usar'}
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={generate}
              disabled={loading || !selected}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {status ? 'Crear token nuevo' : 'Crear token'}
            </button>
            {status && (
              <button onClick={revoke} className="rounded-xl border border-border px-4 text-sm font-semibold text-rose-600 dark:text-rose-400">
                Revocar
              </button>
            )}
          </div>

          {token && (
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Cópialo ahora: no se vuelve a mostrar.
              </p>
              {copyRow('Cabecera Authorization', `Bearer ${token}`)}
            </div>
          )}

          {copyRow('Dirección (URL)', url)}

          <div>
            <h3 className="text-xs font-semibold text-foreground mb-2">Cómo montar el atajo</h3>
            <ol className="list-decimal pl-4 space-y-1.5 text-xs text-muted-foreground">
              <li>Abre <strong>Atajos</strong> → Automatización → <strong>+</strong> → <strong>Transacción</strong> (o «Wallet»).</li>
              <li>Elige tus tarjetas y marca <strong>Ejecutar inmediatamente</strong>.</li>
              <li>Añade la acción <strong>Obtener contenido de URL</strong> y pega la dirección de arriba.</li>
              <li>Método <strong>POST</strong>. Cabecera <code>Authorization</code> con el valor que has copiado.</li>
              <li>
                Cuerpo <strong>JSON</strong> con tres campos de texto: <code>amount</code> = Importe,{' '}
                <code>merchant</code> = Comerciante y <code>card</code> = Tarjeta (de «Entrada del atajo»).
              </li>
              <li>Activa las notificaciones en Fintek para que te avise con cada pago.</li>
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
