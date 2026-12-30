'use client';

import { useState } from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { AccountPickerSheet, type PickerAccount } from '@/components/ui/account-picker-sheet';
import { CARD_COLORS, DEFAULT_CARD_COLOR } from '@/lib/cardColors';
import { cn } from '@/lib/utils';
import PayCard from './PayCard';
import CopyRow from './CopyRow';

export type CardDraft = { name: string; accountId: string; color: string };

type Props = {
  /** Con valores, se edita esa tarjeta (su token no cambia). */
  initial?: CardDraft;
  accounts: PickerAccount[];
  url: string;
  onClose: () => void;
  /** Al crear devuelve el token, que solo se ve una vez. */
  onSave: (draft: CardDraft) => Promise<{ token?: string; error?: string }>;
  onRevoke?: () => void;
};

export default function CardDialog({ initial, accounts, url, onClose, onSave, onRevoke }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [accountId, setAccountId] = useState(initial?.accountId ?? '');
  const [color, setColor] = useState(initial?.color ?? DEFAULT_CARD_COLOR);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const account = accounts.find(a => a.id === accountId);
  const problem = !name.trim() ? 'Ponle un nombre' : !account ? 'Elige la cuenta' : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    const result = await onSave({ name: name.trim(), accountId, color });
    setBusy(false);
    if (result.error) toast.error(result.error);
    else if (result.token) setToken(result.token);
    else onClose();
  };

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        className="p-5 sm:max-w-md"
        // El token no se vuelve a mostrar: que un toque fuera no lo cierre sin querer.
        onInteractOutside={e => { if (token) e.preventDefault(); }}
      >
        <DialogTitle>{token ? 'Copia el token' : initial ? 'Editar tarjeta' : 'Nueva tarjeta'}</DialogTitle>
        <PayCard name={name.trim()} color={color} account={account} footnote={token ? 'Lista para usar' : 'Atajo de Apple Pay'} className="mx-auto max-w-72" />

        {token ? (
          <div className="space-y-3">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              No se vuelve a mostrar. Pégalo en el atajo de esta tarjeta.
            </p>
            <CopyRow label="Dirección (URL)" value={url} />
            <CopyRow label="Cabecera Authorization" value={`Bearer ${token}`} />
            <button type="button" onClick={onClose} className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              Ya lo he copiado
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-foreground">Nombre de la tarjeta</span>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={40}
                placeholder="BBVA joven azul"
                className="h-12 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <div className="overflow-hidden rounded-xl border border-input">
              <AccountPickerSheet accounts={accounts} value={accountId} onValueChange={setAccountId} label="Cuenta" placeholder="Elegir cuenta" />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-foreground">Color</legend>
              <div className="grid grid-cols-5 justify-items-center gap-2">
                {CARD_COLORS.map(c => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-label={c.label}
                    aria-pressed={color === c.value}
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-transform duration-150 ease-out active:scale-95 motion-reduce:transform-none',
                      color === c.value ? 'ring-2 ring-foreground' : 'ring-1 ring-border',
                    )}
                    style={{ backgroundColor: c.value }}
                  >
                    {color === c.value && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={!!problem || busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {problem ?? (initial ? 'Guardar cambios' : 'Crear y ver token')}
            </button>
            {onRevoke && (
              <button type="button" onClick={onRevoke} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400">
                <Trash2 className="h-4 w-4" /> Revocar su token
              </button>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
