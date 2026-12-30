'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { AccountPickerSheet, type PickerAccount } from '@/components/ui/account-picker-sheet';
import { AmountHeroInput } from '@/components/ui/amount-hero-input';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { CategoryPickerSheet } from '@/components/ui/category-picker-sheet';

export type TransactionType = 'expense' | 'income' | 'transfer';

type Category = { id: string; name: string; icon?: string; color?: string };

type Props = {
  type: TransactionType;
  amount: string;
  onAmountChange: (value: string) => void;
  amountRef?: React.Ref<HTMLInputElement>;
  autoFocusAmount?: boolean;
  /** Atributos del campo de concepto: valor, cambios, teclado y foco. */
  description: React.ComponentProps<'input'>;
  /** Lista de sugerencias, colgada del campo de concepto. */
  suggestions?: React.ReactNode;
  date: string;
  onDateChange: (value: string) => void;
  accounts: PickerAccount[];
  accountId: string;
  onAccountChange: (id: string) => void;
  toAccountId?: string;
  onToAccountChange?: (id: string) => void;
  categories: Category[];
  categoryId: string;
  onCategoryChange: (id: string) => void;
  frequentCategoryIds?: string[];
  children?: React.ReactNode;
};

/** Los campos de un movimiento, iguales al crear y al editar. Guardar es cosa de quien lo usa. */
export function TransactionFields({
  type, amount, onAmountChange, amountRef, autoFocusAmount, description, suggestions, date, onDateChange,
  accounts, accountId, onAccountChange, toAccountId = '', onToAccountChange,
  categories, categoryId, onCategoryChange, frequentCategoryIds, children,
}: Props) {
  const [pickingCategory, setPickingCategory] = useState(false);
  const category = categories.find(c => c.id === categoryId);
  const transfer = type === 'transfer';

  return (
    <div className="space-y-3">
      <AmountHeroInput ref={amountRef} value={amount} onValueChange={onAmountChange} tone={type} autoFocus={autoFocusAmount} />

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            placeholder="Descripción"
            aria-label="Descripción"
            {...description}
            className="w-full rounded-xl border border-border bg-muted/60 px-3 py-2.5 text-sm font-medium text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-ring focus:bg-card focus:ring-2 focus:ring-ring"
          />
          {suggestions}
        </div>
        <input
          type="date"
          aria-label="Fecha"
          value={date}
          onChange={e => onDateChange(e.target.value)}
          className="w-[8.75rem] min-w-0 shrink-0 rounded-xl border border-border bg-muted/60 px-2 py-2.5 text-sm font-medium text-foreground outline-none"
        />
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        <AccountPickerSheet accounts={accounts} value={accountId} onValueChange={onAccountChange} label={transfer ? 'Desde' : 'Cuenta'} />
        {transfer && onToAccountChange && (
          <AccountPickerSheet accounts={accounts} value={toAccountId} onValueChange={onToAccountChange} label="Para" excludeIds={[accountId]} />
        )}
        <button
          type="button"
          onClick={() => setPickingCategory(true)}
          className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-muted/60 active:bg-muted"
        >
          <span className="shrink-0 text-sm text-muted-foreground">{transfer ? 'Categoría (opcional)' : 'Categoría'}</span>
          <span className="flex min-w-0 items-center gap-2">
            {category ? (
              <>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: category.color ? `${category.color}20` : 'var(--muted)' }}>
                  <CategoryIcon name={category.icon} className="h-3.5 w-3.5" style={{ color: category.color || 'var(--muted-foreground)' }} />
                </span>
                <span className="truncate text-sm font-semibold text-foreground">{category.name}</span>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">Elegir</span>
            )}
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </span>
        </button>
        {transfer && category && (
          <button type="button" onClick={() => onCategoryChange('')} className="w-full px-3.5 py-2 text-right text-xs font-semibold text-muted-foreground hover:bg-muted/60">
            Quitar categoría
          </button>
        )}
      </div>

      {children}

      <CategoryPickerSheet
        open={pickingCategory}
        onClose={() => setPickingCategory(false)}
        categories={categories}
        selectedId={categoryId}
        onSelect={onCategoryChange}
        frequentIds={frequentCategoryIds}
      />
    </div>
  );
}
