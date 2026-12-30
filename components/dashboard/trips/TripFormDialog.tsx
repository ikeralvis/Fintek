'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { todayLocal } from '@/lib/utils/localDate';
import { tripDays, type Trip } from '@/lib/trips';
import type { TripDraft } from '@/lib/useTrips';
import CountryPickerSheet from './CountryPickerSheet';

type Props = {
  trip?: Trip;
  onClose: () => void;
  onSave: (draft: TripDraft) => Promise<{ error?: string }>;
};

const field = 'h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Se monta al abrir, así el formulario siempre arranca con los datos actuales. */
export default function TripFormDialog({ trip, onClose, onSave }: Props) {
  const [name, setName] = useState(trip?.name ?? '');
  const [country, setCountry] = useState<string | null>(trip?.country_code ?? null);
  const [start, setStart] = useState(trip?.start_date ?? todayLocal());
  const [end, setEnd] = useState(trip?.end_date ?? trip?.start_date ?? todayLocal());
  const [saving, setSaving] = useState(false);

  const days = start && end && end >= start ? tripDays({ start_date: start, end_date: end }) : 0;
  const problem = !name.trim() ? 'Escribe el destino'
    : !days ? 'Revisa las fechas'
    : days > 367 ? 'Un viaje puede durar como mucho un año'
    : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || saving) return;
    setSaving(true);
    const { error } = await onSave({ name: name.trim(), country_code: country, start_date: start, end_date: end });
    setSaving(false);
    if (error) toast.error(error);
  };

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="p-5">
        <DialogTitle>{trip ? 'Editar viaje' : 'Nuevo viaje'}</DialogTitle>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-foreground">Destino</span>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="Burdeos" className={field} />
          </label>
          <div className="space-y-1.5">
            <span className="text-sm font-medium text-foreground">País</span>
            <CountryPickerSheet value={country} onChange={setCountry} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0 space-y-1.5">
              <span className="text-sm font-medium text-foreground">Ida</span>
              <input
                type="date"
                value={start}
                onChange={e => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }}
                className={field}
              />
            </label>
            <label className="min-w-0 space-y-1.5">
              <span className="text-sm font-medium text-foreground">Vuelta</span>
              <input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} className={field} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {days > 0 ? `${days} ${days === 1 ? 'día' : 'días'}` : 'La vuelta no puede ser antes de la ida'}
          </p>
          <button
            type="submit"
            disabled={!!problem || saving}
            className="h-12 w-full rounded-xl text-sm font-semibold transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none"
          >
            {saving ? 'Guardando…' : problem ?? (trip ? 'Guardar cambios' : 'Crear viaje')}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
