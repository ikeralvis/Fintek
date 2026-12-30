'use client';

import { confirmAction } from '@/components/ui/confirm-dialog';
import { useState } from 'react';
import { Plus, Trash2, Building2, Edit2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { EmptyState } from '@/components/ui/empty-state';
import BankDialog, { type Bank } from './BankDialog';

type Props = {
  initialBanks: Bank[];
  userId: string;
  onBanksUpdate?: () => void;
};

export default function BanksManager({ initialBanks, userId, onBanksUpdate }: Props) {
  const [banks, setBanks] = useState<Bank[]>(initialBanks);
  const [dialog, setDialog] = useState<{ key: number; open: boolean; bank?: Bank }>({ key: 0, open: false });
  const openDialog = (bank?: Bank) => setDialog(d => ({ key: d.key + 1, open: true, bank }));

  const supabase = createClient();

  const handleSaved = (saved: Bank) => {
    setBanks(list => (list.some(b => b.id === saved.id) ? list.map(b => (b.id === saved.id ? saved : b)) : [...list, saved]));
    onBanksUpdate?.();
  };

  const handleDeleteBank = async (bankId: string, bankName: string) => {
    if (!(await confirmAction({ title: `¿Eliminar "${bankName}"?` }))) return;

    try {
      const { error } = await supabase
        .from('banks')
        .delete()
        .eq('id', bankId);

      if (error) throw error;

      setBanks(banks.filter(bank => bank.id !== bankId));
      if (onBanksUpdate) onBanksUpdate();
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Botón para añadir */}
      <button
        onClick={() => openDialog()}
        className="w-full p-6 rounded-2xl border-2 border-dashed border-border text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors flex items-center justify-center gap-3 group"
      >
        <div className="w-10 h-10 rounded-full bg-muted group-hover:bg-muted flex items-center justify-center transition-colors">
          <Plus className="w-5 h-5" />
        </div>
        <span className="font-semibold">Añadir Banco</span>
      </button>

      <BankDialog
        key={dialog.key}
        open={dialog.open}
        onClose={() => setDialog(d => ({ ...d, open: false }))}
        bank={dialog.bank}
        banks={banks}
        userId={userId}
        onSaved={handleSaved}
      />

      {/* Lista de bancos */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">
          {banks.length} {banks.length === 1 ? 'Banco' : 'Bancos'}
        </h3>

        {banks.length === 0 ? (
          <EmptyState icon={Building2} title="No hay bancos creados" />
        ) : (
          <div className="space-y-2">
            {banks.map((bank) => (
              <div
                key={bank.id}
                className="flex items-center justify-between p-5 rounded-2xl border border-border bg-card hover:border-primary/30 hover:shadow-sm transition-all group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm overflow-hidden shrink-0 ${bank.logo_url ? 'bg-white p-1' : ''}`}
                    style={{ backgroundColor: bank.logo_url ? undefined : (bank.color || '#000000') }}
                  >
                    {bank.logo_url ? (
                      <img src={bank.logo_url} alt={bank.name} className="w-full h-full object-contain" />
                    ) : (
                      <Building2 className="w-5 h-5" />
                    )}
                  </div>
                  {/*
                   * El logo de la mayoría de bancos ES un logotipo con el nombre incluido
                   * (wordmark): repetir el nombre al lado es una etiqueta duplicada. Solo se
                   * muestra el nombre en texto cuando no hay logo (fallback con icono genérico).
                   */}
                  {!bank.logo_url && (
                    <span className="font-semibold text-foreground truncate">{bank.name}</span>
                  )}
                </div>

                <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => openDialog(bank)}
                    className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                    title={bank.logo_url ? bank.name : undefined}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteBank(bank.id, bank.name)}
                    className="p-2 hover:bg-accent-500/10 rounded-lg text-accent-600 dark:text-accent-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
