'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { ColorSwatches } from '@/components/ui/color-swatches';
import { Modal } from '@/components/ui/modal';

export type Bank = {
  id: string;
  name: string;
  user_id: string;
  created_at: string;
  color?: string;
  logo_url?: string;
};

const COLORS = [
  { value: '#EC0000', label: 'Rojo' },
  { value: '#004481', label: 'Azul oscuro' },
  { value: '#0070CE', label: 'Azul claro' },
  { value: '#0099CC', label: 'Cian' },
  { value: '#FF6200', label: 'Naranja' },
  { value: '#FF0000', label: 'Rojo vivo' },
  { value: '#000000', label: 'Negro' },
  { value: '#00D1B2', label: 'Turquesa' },
  { value: '#ED0080', label: 'Rosa' },
  { value: '#10B981', label: 'Verde' },
  { value: '#8B5CF6', label: 'Violeta' },
  { value: '#6B7280', label: 'Gris' },
];

const LOGOS: Record<string, string> = {
  'BBVA': 'https://logos-world.net/wp-content/uploads/2021/02/BBVA-Logo.png',
  'Santander': 'https://logos-world.net/wp-content/uploads/2020/11/Santander-Logo.png',
  'CaixaBank': 'https://logos-world.net/wp-content/uploads/2020/12/CaixaBank-Logo-700x394.png',
  'ING': 'https://logos-world.net/wp-content/uploads/2023/02/ING-Logo-500x281.png',
  'Kutxabank': 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Kutxabank.svg/960px-Kutxabank.svg.png',
  'Ibercaja': 'https://logos-world.net/wp-content/uploads/2020/12/Ibercaja-Logo.png',
  'Abanca': 'https://logos-world.net/wp-content/uploads/2020/12/Abanca-Logo.png',
  'Laboral Kutxa': 'https://upload.wikimedia.org/wikipedia/commons/7/74/Logo_Laboral_Kutxa.JPG',
  'Revolut': 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/73/Revolut_logo.svg/2560px-Revolut_logo.svg.png',
};

const FIELD = 'w-full rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-ring';

/**
 * Alta y edición de un banco. Sin `bank` crea uno.
 * El estado se inicia al montar: quien lo abre le pone una `key` distinta en cada apertura.
 */
export default function BankDialog({ open, onClose, bank, banks, userId, onSaved }: {
  open: boolean;
  onClose: () => void;
  bank?: Bank;
  banks: Bank[];
  userId: string;
  onSaved: (saved: Bank) => void;
}) {
  const [name, setName] = useState(bank?.name ?? '');
  const [color, setColor] = useState(bank?.color || '#0070CE');
  const [logo, setLogo] = useState(bank?.logo_url ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const preset = Object.keys(LOGOS).find(key => LOGOS[key] === logo) ?? '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('El nombre del banco no puede estar vacío');
    if (banks.some(b => b.id !== bank?.id && b.name.toLowerCase() === trimmed.toLowerCase())) return setError('Este banco ya existe');

    setError('');
    setLoading(true);
    const values = { name: trimmed, color, logo_url: logo || null };
    const table = createClient().from('banks');
    const { data, error: failed } = await (bank
      ? table.update(values).eq('id', bank.id)
      : table.insert([{ ...values, user_id: userId }])
    ).select().single();
    setLoading(false);
    if (failed || !data) return setError(failed?.message || 'No se ha podido guardar');
    onSaved(data as Bank);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={bank ? 'Editar banco' : 'Añadir banco'}
      className="sm:max-w-md"
      footer={
        <>
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="bank-form" size="lg" disabled={loading}>{loading ? 'Guardando...' : bank ? 'Guardar' : 'Crear banco'}</Button>
        </>
      }
    >
      <form id="bank-form" onSubmit={submit} className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="bank-preset" className="block text-sm font-semibold text-foreground">Banco</label>
          <select
            id="bank-preset"
            value={preset}
            onChange={e => {
              setLogo(LOGOS[e.target.value] ?? '');
              if (e.target.value) setName(e.target.value);
            }}
            className={FIELD}
          >
            <option value="">Otro banco</option>
            {Object.keys(LOGOS).map(key => <option key={key} value={key}>{key}</option>)}
          </select>
          <input aria-label="Nombre del banco" value={name} onChange={e => setName(e.target.value)} placeholder="Nombre del banco" className={FIELD} />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Color</p>
          <ColorSwatches colors={COLORS} value={color} onChange={setColor} />
        </div>

        <div className="space-y-2">
          <label htmlFor="bank-logo" className="block text-sm font-semibold text-foreground">Logo (opcional)</label>
          <input id="bank-logo" type="url" value={logo} onChange={e => setLogo(e.target.value)} placeholder="Dirección de la imagen" className={FIELD} />
        </div>

        {error && <p role="alert" className="rounded-xl bg-accent-500/10 p-3 text-sm font-medium text-accent-700 dark:text-accent-400">{error}</p>}
      </form>
    </Modal>
  );
}
