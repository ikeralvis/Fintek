'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import CategoryIcon, { AVAILABLE_ICONS, iconLabels } from '@/components/ui/CategoryIcon';
import { ColorSwatches } from '@/components/ui/color-swatches';
import { Modal } from '@/components/ui/modal';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';

export type Category = {
  id: string;
  name: string;
  user_id: string;
  created_at: string;
  icon?: string;
  color?: string;
};

const COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#22C55E',
  '#14B8A6', '#06B6D4', '#0EA5E9', '#3B82F6', '#6366F1', '#8B5CF6',
  '#A855F7', '#D946EF', '#EC4899', '#6B7280',
].map((value, i) => ({ value, label: `Color ${i + 1}` }));

const EMOJIS = [
  '🍔', '🍕', '🍺', '☕', '🛒', '🏠', '💡', '📱', '🚗', '🚌', '✈️', '🎬',
  '🎮', '🎵', '📚', '💊', '🏥', '👕', '💳', '💰', '🎁', '🐕', '🏋️', '💼',
];

/**
 * Alta y edición de una categoría. Sin `category` crea una.
 * El estado se inicia al montar: quien lo abre le pone una `key` distinta en cada apertura.
 */
export default function CategoryDialog({ open, onClose, category, categories, userId, onSaved }: {
  open: boolean;
  onClose: () => void;
  category?: Category;
  categories: Category[];
  userId: string;
  onSaved: (saved: Category) => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon || 'cart');
  const [color, setColor] = useState(category?.color || '#3B82F6');
  const [kind, setKind] = useState<'icons' | 'emojis'>(/\p{Extended_Pictographic}/u.test(category?.icon ?? '') ? 'emojis' : 'icons');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('El nombre no puede estar vacío');
    if (categories.some(c => c.id !== category?.id && c.name.toLowerCase() === trimmed.toLowerCase())) return setError('Esta categoría ya existe');

    setError('');
    setLoading(true);
    const values = { name: trimmed, icon, color };
    const table = createClient().from('categories');
    const { data, error: failed } = await (category
      ? table.update(values).eq('id', category.id)
      : table.insert([{ ...values, user_id: userId }])
    ).select().single();
    setLoading(false);
    if (failed || !data) return setError(failed?.message || 'No se ha podido guardar');
    onSaved(data as Category);
    onClose();
  };

  const options = kind === 'emojis' ? EMOJIS : AVAILABLE_ICONS;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? 'Editar categoría' : 'Nueva categoría'}
      className="sm:max-w-md"
      footer={
        <>
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="category-form" size="lg" disabled={loading}>{loading ? 'Guardando...' : category ? 'Guardar' : 'Crear'}</Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl" style={{ backgroundColor: `${color}1F` }} aria-hidden>
            <CategoryIcon name={icon} className="h-5 w-5" style={{ color }} />
          </span>
          <input
            aria-label="Nombre de la categoría"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Nombre de la categoría"
            className="min-w-0 flex-1 rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <ColorSwatches colors={COLORS} value={color} onChange={setColor} />

        <Segmented
          label="Tipo de icono"
          value={kind}
          onChange={next => { setKind(next); setIcon(next === 'emojis' ? '💰' : 'cart'); }}
          options={[{ value: 'icons', label: 'Iconos' }, { value: 'emojis', label: 'Emojis' }]}
        />

        <div className="grid max-h-44 grid-cols-7 gap-1.5 overflow-y-auto rounded-xl border border-border bg-muted/60 p-2 sm:grid-cols-8">
          {options.map(code => (
            <button
              key={code}
              type="button"
              aria-pressed={icon === code}
              aria-label={iconLabels[code] ?? code}
              onClick={() => setIcon(code)}
              className={cn('flex aspect-square items-center justify-center rounded-lg text-lg', icon === code ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}
            >
              {kind === 'emojis' ? code : <CategoryIcon name={code} className={cn('h-4 w-4', icon === code ? 'text-primary-foreground' : 'text-muted-foreground')} />}
            </button>
          ))}
        </div>

        {error && <p role="alert" className="rounded-xl bg-accent-500/10 p-3 text-sm font-medium text-accent-700 dark:text-accent-400">{error}</p>}
      </form>
    </Modal>
  );
}
