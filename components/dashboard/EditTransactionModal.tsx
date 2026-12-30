'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { updateTransfer } from '@/lib/actions/transfers';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/modal';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { TransactionFields, type TransactionType } from '@/components/dashboard/TransactionFields';
import { useDashboard } from '@/lib/DashboardContext';
import { suggestCategoryId } from '@/lib/preferences';
import { usePreferences } from '@/lib/usePreferences';
import { getFrequentCategoryIds } from '@/lib/frequentCategories';
import { cn } from '@/lib/utils';
import SharedExpenseFields from '@/components/dashboard/SharedExpenseFields';
import { sharedFormError, sharedPayload, sharedStateFrom, type SharedFormState } from '@/lib/sharedExpenses';

type Category = {
    id: string;
    name: string;
    icon?: string;
    color?: string;
};

type Account = {
    id: string;
    name: string;
    banks?: {
        name: string;
        color: string;
        logo_url?: string | null;
    } | null;
    current_balance: number;
};

type Transaction = {
    id: string;
    amount: number;
    type: string;
    description?: string;
    transaction_date: string;
    category_id?: string;
    account_id: string;
    shared_amount?: number | null;
    reimburses_id?: string | null;
    related_account_id?: string | null;
    categories?: Category | null;
};

type Props = {
    transaction: Transaction;
    categories: Category[];
    accounts: Account[];
    onClose: () => void;
    onSaved: () => void;
};

export default function EditTransactionModal({ transaction, categories, accounts, onClose, onSaved }: Props) {
    const router = useRouter();
    const supabase = createClient();
    const { transactions } = useDashboard();
    const [loading, setLoading] = useState(false);
    // En táctil el autofocus abre el teclado y tapa el sheet inferior.
    const [isTouchDevice] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);

    const [amount, setAmount] = useState(transaction.amount.toString());
    const [description, setDescription] = useState(transaction.description || '');
    const [type, setType] = useState<TransactionType>(transaction.type as TransactionType);
    const transfer = type === 'transfer';
    const [accountId, setAccountId] = useState(transaction.account_id);
    const [toAccountId, setToAccountId] = useState(transaction.related_account_id || '');
    const [categoryId, setCategoryId] = useState(transaction.category_id || '');
    const [date, setDate] = useState(transaction.transaction_date.split('T')[0]);
    const [sharedState, setSharedState] = useState<SharedFormState>(() => sharedStateFrom(transaction));

    // Igual que en Nueva Transacción: recuerda si la categoría actual la puso la
    // auto-categorización, para no pisar una elección manual mientras se sigue escribiendo.
    const autoCategoryIdRef = useRef<string | null>(null);

    const selectedCategory = categories.find(c => c.id === categoryId);
    const frequentCategoryIds = useMemo(
        () => getFrequentCategoryIds(transactions, type, 5),
        [transactions, type]
    );
    const { preferences } = usePreferences();

    const handleDescriptionChange = (value: string) => {
        setDescription(value);
        if (!transfer && (!categoryId || categoryId === autoCategoryIdRef.current)) {
            const match = suggestCategoryId(value, categories, preferences);
            if (match && match !== categoryId) {
                setCategoryId(match);
                autoCategoryIdRef.current = match;
            }
        }
    };

    const handleSelectCategory = (id: string) => {
        setCategoryId(id);
        autoCategoryIdRef.current = null;
    };

    const parsedAmount = Number.parseFloat(amount) || 0;
    const sharedError = sharedFormError(type, parsedAmount, sharedState);
    const canSubmit = parsedAmount > 0 && !!accountId && !sharedError
        && (transfer ? !!toAccountId && toAccountId !== accountId : !!categoryId);

    const handleSubmit = async () => {
        if (!canSubmit) return;
        setLoading(true);

        // Si se deja el título vacío, el nombre de la categoría elegida hace de título por defecto.
        const finalDescription = description.trim() || (transfer ? 'Transferencia' : selectedCategory?.name || '');

        try {
            const newAmount = Number.parseFloat(amount);

            if (transfer) {
                const result = await updateTransfer(transaction.id, {
                    fromAccountId: accountId,
                    toAccountId,
                    categoryId: categoryId || null,
                    amount: newAmount,
                    description: finalDescription,
                    transactionDate: date,
                });
                if (result.error) throw new Error(result.error);
                toast.success('Transferencia actualizada');
                onSaved();
                router.refresh();
                return;
            }

            // Update transaction (el trigger de la BD actualiza automáticamente los saldos)
            const { error } = await supabase
                .from('transactions')
                .update({
                    amount: newAmount,
                    description: finalDescription,
                    type,
                    category_id: categoryId,
                    account_id: accountId,
                    transaction_date: date,
                    ...sharedPayload(type, sharedState),
                })
                .eq('id', transaction.id);

            if (error) throw error;

            onSaved();
            router.refresh();
        } catch (error) {
            console.error(error);
            toast.error(transfer && error instanceof Error ? error.message : 'No se pudo guardar el movimiento');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title={transfer ? 'Editar transferencia' : 'Editar movimiento'}
            className="sm:max-w-md"
            footer={
                <>
                    <Button variant="outline" onClick={onClose} className="flex-1">
                        Cancelar
                    </Button>
                    <Button
                        onClick={handleSubmit}
                        disabled={loading || !canSubmit}
                        className={cn(
                            'flex-1 disabled:opacity-100',
                            !canSubmit || loading
                                ? 'bg-muted text-muted-foreground hover:bg-muted'
                                : type === 'income'
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-600/90'
                                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                        )}
                    >
                        {loading ? 'Guardando...' : 'Guardar'}
                    </Button>
                </>
            }
        >
                <div className="space-y-4">
                    {!transfer && (
                        <Tabs value={type} onValueChange={(v) => setType(v as TransactionType)}>
                            <TabsList className="w-full">
                                <TabsTrigger value="expense" className="flex-1 data-[state=active]:text-accent-600 dark:data-[state=active]:text-accent-400">Gasto</TabsTrigger>
                                <TabsTrigger value="income" className="flex-1 data-[state=active]:text-secondary-600 dark:data-[state=active]:text-secondary-400">Ingreso</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    )}

                    <TransactionFields
                        type={type}
                        amount={amount}
                        onAmountChange={setAmount}
                        autoFocusAmount={!isTouchDevice}
                        description={{ value: description, onChange: (e) => handleDescriptionChange(e.target.value) }}
                        date={date}
                        onDateChange={setDate}
                        accounts={accounts}
                        accountId={accountId}
                        onAccountChange={setAccountId}
                        toAccountId={toAccountId}
                        onToAccountChange={setToAccountId}
                        categories={categories}
                        categoryId={categoryId}
                        onCategoryChange={handleSelectCategory}
                        frequentCategoryIds={frequentCategoryIds}
                    >
                        {!transfer && (
                            <SharedExpenseFields
                                type={type}
                                amount={parsedAmount}
                                value={sharedState}
                                onChange={setSharedState}
                                transactions={transactions}
                                excludeId={transaction.id}
                                onPickPending={(p) => setAmount(String(Math.round(p * 100) / 100))}
                            />
                        )}
                        {sharedError && parsedAmount > 0 && (
                            <p className="px-1 text-xs font-semibold text-accent-600 dark:text-accent-400">{sharedError}</p>
                        )}
                    </TransactionFields>
                </div>

        </Modal>
    );
}
