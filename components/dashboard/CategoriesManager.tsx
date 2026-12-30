'use client';

import { confirmAction } from '@/components/ui/confirm-dialog';
import { useMemo, useState } from 'react';
import { Plus, Trash2, Tag, Pencil, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { groupCategories } from '@/lib/categoryGroups';
import CategoryDialog, { type Category } from './CategoryDialog';

type Props = {
  initialCategories: Category[];
  userId: string;
};

// Suggested categories with SHORT CODES (max 10 chars for varchar(10))
const SUGGESTED_CATEGORIES = [
  { name: 'Alimentación', icon: 'food', color: '#F97316' },
  { name: 'Restaurante', icon: 'pizza', color: '#EF4444' },
  { name: 'Transporte', icon: 'car', color: '#3B82F6' },
  { name: 'Vivienda', icon: 'home', color: '#8B5CF6' },
  { name: 'Servicios', icon: 'light', color: '#F59E0B' },
  { name: 'Ocio', icon: 'film', color: '#EC4899' },
  { name: 'Salud', icon: 'pill', color: '#22C55E' },
  { name: 'Educación', icon: 'edu', color: '#6366F1' },
  { name: 'Ropa', icon: 'shirt', color: '#D946EF' },
  { name: 'Tecnología', icon: 'phone', color: '#0EA5E9' },
  { name: 'Viajes', icon: 'plane', color: '#14B8A6' },
  { name: 'Ahorro', icon: 'wallet', color: '#84CC16' },
  { name: 'Inversiones', icon: 'up', color: '#22C55E' },
  { name: 'Suscripciones', icon: 'bill', color: '#A855F7' },
  { name: 'Regalos', icon: 'gift', color: '#EC4899' },
  { name: 'Mascotas', icon: 'dog', color: '#F97316' },
  { name: 'Deportes', icon: 'gym', color: '#06B6D4' },
  { name: 'Trabajo', icon: 'work', color: '#6B7280' },
];

export default function CategoriesManager({ initialCategories, userId }: Props) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [loading, setLoading] = useState(false);
  const [listQuery, setListQuery] = useState('');
  const [dialog, setDialog] = useState<{ key: number; open: boolean; category?: Category }>({ key: 0, open: false });
  const openDialog = (category?: Category) => setDialog(d => ({ key: d.key + 1, open: true, category }));

  const supabase = createClient();
  const groupedList = useMemo(() => groupCategories(categories, listQuery), [categories, listQuery]);

  const handleSaved = (saved: Category) => {
    setCategories(list => (list.some(c => c.id === saved.id) ? list.map(c => (c.id === saved.id ? saved : c)) : [...list, saved]));
  };

  const addSuggestion = async ({ name, icon, color }: { name: string; icon: string; color: string }) => {
    setLoading(true);
    const { data, error } = await supabase.from('categories').insert([{ name, icon, color, user_id: userId }]).select().single();
    setLoading(false);
    if (error || !data) toast.error('No se ha podido añadir');
    else handleSaved(data);
  };

  const handleDeleteCategory = async (categoryId: string, categoryName: string) => {
    if (!(await confirmAction({ title: `¿Eliminar "${categoryName}"?` }))) return;
    try {
      await supabase.from('categories').delete().eq('id', categoryId);
      setCategories(categories.filter(cat => cat.id !== categoryId));
    } catch (err) {
      console.error(err);
      toast.error('Error al eliminar');
    }
  };

  const availableSuggestions = SUGGESTED_CATEGORIES.filter(
    s => !categories.some(cat => cat.name.toLowerCase() === s.name.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Quick suggestions - always visible */}
      {availableSuggestions.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Añadir rápido</p>
          <div className="flex flex-wrap gap-1.5">
            {availableSuggestions.slice(0, 12).map(s => (
              <button key={s.name} type="button" onClick={() => addSuggestion(s)} disabled={loading} className="px-2.5 py-1.5 text-xs bg-muted/60 border border-border rounded-lg hover:bg-muted text-foreground flex items-center gap-1.5 transition-colors">
                <CategoryIcon name={s.icon} className="w-3.5 h-3.5" style={{ color: s.color }} />
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => openDialog()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <Plus className="h-4 w-4" />
        Nueva categoría
      </button>

      {/* Categories List */}
      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="font-bold text-foreground">Mis Categorías ({categories.length})</h3>
        </div>

        {categories.length > 8 && (
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder="Buscar categoría..."
              className="w-full rounded-xl border border-border bg-muted/60 py-2.5 pl-9 pr-3 text-sm font-medium text-foreground placeholder-muted-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}

        {categories.length === 0 ? (
          <EmptyState icon={Tag} title="No tienes categorías" />
        ) : groupedList.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sin resultados para "{listQuery}"</p>
        ) : (
          <div className="space-y-4">
            {groupedList.map(({ group, items }) => (
              <div key={group}>
                <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{group}</p>
                <div className="space-y-2">
                  {items.map(category => (
                    <div key={category.id} className="flex items-center justify-between p-4 bg-card rounded-xl border border-border group">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm" style={{ backgroundColor: `${category.color || '#3B82F6'}15` }}>
                          <CategoryIcon name={category.icon} className="w-5 h-5" style={{ color: category.color || '#3B82F6' }} />
                        </div>
                        <span className="font-bold text-foreground">{category.name}</span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => openDialog(category)}
                          className="p-2 text-primary bg-primary/10 border border-primary/20 hover:bg-primary/20 rounded-xl shadow-sm transition-colors"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(category.id, category.name)}
                          className="p-2 text-accent-700 dark:text-accent-400 bg-accent-500/15 border border-accent-500/20 hover:bg-accent-500/25 rounded-xl shadow-sm transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CategoryDialog
        key={dialog.key}
        open={dialog.open}
        onClose={() => setDialog(d => ({ ...d, open: false }))}
        category={dialog.category}
        categories={categories}
        userId={userId}
        onSaved={handleSaved}
      />
    </div>
  );
}