'use client';

import { confirmAction } from '@/components/ui/confirm-dialog';
import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronLeft, ChevronRight, X, Database, CalendarRange, List, LayoutGrid } from 'lucide-react';
import { motion, AnimatePresence, type PanInfo } from 'motion/react';
import { format, parseISO, isSameDay, isSameMonth, startOfMonth, endOfMonth, eachDayOfInterval, subMonths, addMonths } from 'date-fns';
import { es } from 'date-fns/locale';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import EditTransactionModal from './EditTransactionModal';
import EditTransferModal from './EditTransferModal';
import ImportTransactionsModal from './ImportTransactionsModal';
import PendingBanner from './PendingBanner';
import SwipeActionRow from './SwipeActionRow';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { SelectSheet, type SelectSheetOption } from '@/components/ui/select-sheet';
import { deleteTransfer } from '@/lib/actions/transfers';
import { useDashboard } from '@/lib/DashboardContext';
import { invalidateYearTransactions, useYearTransactions } from '@/lib/useYearTransactions';
import { invalidateHomeData } from '@/lib/useHomeData';
import { cn, formatCurrency } from '@/lib/utils';
import { isReimbursement, netAmount, sharedPart } from '@/lib/sharedExpenses';

type Category = {
    id: string;
    name: string;
    icon?: string;
    color?: string;
};

type Account = {
    id: string;
    name: string;
    current_balance: number;
    banks?: {
        name: string;
        color: string;
        logo_url?: string;
    };
};

type Transaction = {
    id: string;
    amount: number;
    type: 'income' | 'expense' | 'transfer';
    description?: string;
    transaction_date: string;
    category_id?: string;
    account_id: string;
    related_account_id?: string | null;
    shared_amount?: number | null;
    reimburses_id?: string | null;
    categories?: Category | null;
    category?: string;
    accounts?: { id?: string; name: string };
};

type Props = {
    initialTransactions: Transaction[];
    accounts: Account[];
    categories: Category[];
};

type ViewMode = 'month' | 'all';
type TypeFilter = 'all' | 'income' | 'expense';
type Layout = 'list' | 'grid';
type GroupBy = 'date' | 'category';

const GROUP_SEGMENTS: { value: GroupBy; label: string }[] = [
    { value: 'date', label: 'Por fecha' },
    { value: 'category', label: 'Por categoría' },
];

const TYPE_SEGMENTS: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'expense', label: 'Gastos' },
    { value: 'income', label: 'Ingresos' },
];

const MONTH_HISTORY = 24;

function capitalize(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Categoría · Concepto" — combina categoría y título en una sola línea legible. */
function categoryAndTitle(categoryName: string, description?: string) {
    const title = description?.trim();
    return title && title.toLowerCase() !== categoryName.toLowerCase()
        ? `${categoryName} · ${title}`
        : categoryName;
}

export default function TransactionsView({ initialTransactions, accounts, categories, initialPeriod }: Props & { initialPeriod?: string }) {
    const router = useRouter();
    const supabase = createClient();
    const { userId, removeTransaction, refreshData } = useDashboard();
    // Periodo inicial desde la URL (?mes=2026-05 | ?mes=todo), para que refrescar o volver de
    // añadir/editar no te devuelva al mes actual.
    const [viewMode, setViewMode] = useState<ViewMode>(initialPeriod === 'todo' ? 'all' : 'month');
    const [currentDate, setCurrentDate] = useState(() => {
        const m = initialPeriod?.match(/^(\d{4})-(\d{2})$/);
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date();
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isPeriodSheetOpen, setIsPeriodSheetOpen] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    // Dirección del último cambio de mes (1 = siguiente, -1 = anterior), para que la
    // transición del label y el gesto de swipe se sientan consistentes entre sí.
    const [monthDirection, setMonthDirection] = useState<1 | -1>(1);

    const [layout, setLayout] = useState<Layout>('list');
    const [groupBy, setGroupBy] = useState<GroupBy>('date');

    // Preferencia de vista por dispositivo; se lee tras montar para no desajustar la hidratación.
    useEffect(() => {
        try {
            const l = window.localStorage.getItem('fintek:txLayout');
            const g = window.localStorage.getItem('fintek:txGroupBy');
            /* eslint-disable react-hooks/set-state-in-effect -- lectura única tras montar (evita desajuste de hidratación) */
            if (l === 'list' || l === 'grid') setLayout(l);
            if (g === 'date' || g === 'category') setGroupBy(g);
            /* eslint-enable react-hooks/set-state-in-effect */
        } catch { /* localStorage no disponible */ }
    }, []);

    const changeLayout = (v: Layout) => {
        setLayout(v);
        try { window.localStorage.setItem('fintek:txLayout', v); } catch { /* ignore */ }
    };
    const changeGroupBy = (v: GroupBy) => {
        setGroupBy(v);
        try { window.localStorage.setItem('fintek:txGroupBy', v); } catch { /* ignore */ }
    };

    const navigateMonth = (dir: 1 | -1) => {
        setMonthDirection(dir);
        setCurrentDate(prev => (dir > 0 ? addMonths(prev, 1) : subMonths(prev, 1)));
    };

    const SWIPE_MONTH_THRESHOLD = 60;
    const handleMonthSwipeEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
        if (info.offset.x <= -SWIPE_MONTH_THRESHOLD) navigateMonth(1);
        else if (info.offset.x >= SWIPE_MONTH_THRESHOLD) navigateMonth(-1);
    };

    const periodOptions: SelectSheetOption[] = useMemo(() => {
        const months: SelectSheetOption[] = Array.from({ length: MONTH_HISTORY }, (_, i) => {
            const d = subMonths(new Date(), i);
            return {
                value: format(d, 'yyyy-MM'),
                label: capitalize(format(d, 'MMMM yyyy', { locale: es })),
            };
        });
        return [
            { value: 'all', label: 'Todo el histórico', description: 'Ver todas las transacciones', icon: <CalendarRange className="h-4 w-4" /> },
            ...months,
        ];
    }, []);

    const periodValue = viewMode === 'all' ? 'all' : format(currentDate, 'yyyy-MM');

    // El contexto solo trae el año en curso. Otro año se pide al navegar a él (una vez por sesión);
    // "Todo el histórico" pide lo anterior de una sola vez y solo si lo eliges.
    const viewedYear = currentDate.getFullYear();
    const pastYears = useMemo(() => [viewedYear], [viewedYear]);
    const noYears = useMemo(() => [] as number[], []);
    const past = useYearTransactions(userId, viewMode === 'all' ? noYears : pastYears, { allPast: viewMode === 'all' });
    const transactions = useMemo(() => {
        if (past.transactions.length === 0) return initialTransactions;
        const catById = new Map(categories.map(c => [c.id, c]));
        const enriched = past.transactions.map(t => ({
            ...t,
            account_id: t.account_id ?? '',
            category_id: t.category_id ?? undefined,
            description: t.description ?? undefined,
            categories: t.category_id ? catById.get(t.category_id) ?? null : null,
        })) as Transaction[];
        return [...initialTransactions, ...enriched];
    }, [initialTransactions, past.transactions, categories]);

    // Refleja el periodo en la URL sin navegar (el mes actual deja la URL limpia).
    useEffect(() => {
        const param = periodValue === 'all' ? 'todo' : periodValue === format(new Date(), 'yyyy-MM') ? null : periodValue;
        const url = new URL(window.location.href);
        if (param) url.searchParams.set('mes', param); else url.searchParams.delete('mes');
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href);
    }, [periodValue]);

    const handlePeriodSelect = (value: string) => {
        if (value === 'all') {
            setViewMode('all');
            return;
        }
        const [year, month] = value.split('-').map(Number);
        setCurrentDate(new Date(year, month - 1, 1));
        setViewMode('month');
    };

    const handleDeleteTransaction = async (tx: Transaction) => {
        if (!(await confirmAction({ title: '¿Eliminar este movimiento?' }))) return;

        setDeletingId(tx.id);
        try {
            if (tx.type === 'transfer') {
                const result = await deleteTransfer(tx.id);
                if (result.error) throw new Error(result.error);
            } else {
                // Eliminar transacción (el trigger de la BD actualiza automáticamente los saldos)
                const { error: delError } = await supabase.from('transactions').delete().eq('id', tx.id);
                if (delError) throw delError;
            }

            removeTransaction(tx.id);
            if (!tx.transaction_date.startsWith(String(new Date().getFullYear()))) invalidateYearTransactions();
            invalidateHomeData();
            toast.success('Transacción eliminada');
            router.refresh();
        } catch (err) {
            console.error('Error deleting transaction:', err);
            toast.error('Error al eliminar la transacción');
        } finally {
            setDeletingId(null);
        }
    };

    // Tras editar: se recarga solo el año en curso (1 petición) y, si el movimiento era de otro
    // año, se vacía esa caché para que se vuelva a pedir. Antes se descargaba todo el histórico.
    const handleEditSaved = async () => {
        const edited = editingTransaction;
        setEditingTransaction(null);
        await refreshData();
        if (edited && !edited.transaction_date.startsWith(String(new Date().getFullYear()))) invalidateYearTransactions();
        invalidateHomeData();
        router.refresh();
    };

    const filteredTransactions = useMemo(() => {
        return transactions.filter(t => {
            const tDate = parseISO(t.transaction_date);
            if (viewMode === 'month' && !isSameMonth(tDate, currentDate)) return false;
            if (typeFilter !== 'all' && t.type !== typeFilter) return false;

            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                const categoryName = t.categories?.name || t.category || '';
                return t.description?.toLowerCase().includes(q) || t.amount.toString().includes(q) || categoryName.toLowerCase().includes(q);
            }
            return true;
        });
    }, [transactions, viewMode, currentDate, typeFilter, searchQuery]);

    const { totalIncome, totalExpense } = useMemo(() => {
        let income = 0, expense = 0;
        filteredTransactions.forEach(t => {
            if (t.type === 'income') { if (!isReimbursement(t)) income += t.amount; }
            else if (t.type === 'expense') expense += netAmount(t);
        });
        return { totalIncome: income, totalExpense: expense };
    }, [filteredTransactions]);

    // Secciones de la lista: por fecha (más reciente primero) o por categoría (mayor importe neto primero).
    const sections = useMemo(() => {
        const grouped = new Map<string, { key: string; title: string; category?: Category | null; items: Transaction[] }>();
        filteredTransactions.forEach(t => {
            const isTransfer = t.type === 'transfer';
            const cat = t.categories;
            const key = groupBy === 'date'
                ? t.transaction_date.substring(0, 10)
                : (t.category_id || cat?.id || (isTransfer ? '__transfer' : '__none'));
            let section = grouped.get(key);
            if (!section) {
                const title = groupBy === 'date'
                    ? (isSameDay(parseISO(key), new Date()) ? 'Hoy' : format(parseISO(key), 'd MMMM yyyy', { locale: es }))
                    : (cat?.name || t.category || (isTransfer ? 'Transferencia' : 'General'));
                section = { key, title, category: groupBy === 'category' ? cat : null, items: [] };
                grouped.set(key, section);
            }
            section.items.push(t);
        });
        const net = (items: Transaction[]) => items.reduce((a, t) => a + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
        const list = Array.from(grouped.values());
        return groupBy === 'date'
            ? list.sort((a, b) => b.key.localeCompare(a.key))
            : list.sort((a, b) => Math.abs(net(b.items)) - Math.abs(net(a.items)));
    }, [filteredTransactions, groupBy]);

    const renderIcon = (t: Transaction, size: 'md' | 'sm' = 'md') => {
        const isTransfer = t.type === 'transfer';
        return (
            <div
                className={cn('rounded-xl flex items-center justify-center shrink-0', size === 'md' ? 'w-10 h-10' : 'w-9 h-9')}
                style={{ backgroundColor: t.categories?.color ? `${t.categories.color}15` : (isTransfer ? '#eff6ff' : '#f5f5f5') }}
            >
                <CategoryIcon
                    name={t.categories?.icon || (isTransfer ? 'down' : (t.type === 'income' ? 'up' : 'down'))}
                    className="w-5 h-5"
                    style={{ color: t.categories?.color || (isTransfer ? '#2563eb' : (t.type === 'income' ? '#10b981' : '#f43f5e')) }}
                />
            </div>
        );
    };

    const amountClass = (t: Transaction) =>
        t.type === 'income' ? 'text-secondary-600 dark:text-secondary-400' : t.type === 'transfer' ? 'text-primary' : 'text-accent-600 dark:text-accent-400';

    const txLabels = (t: Transaction) => {
        const isTransfer = t.type === 'transfer';
        const categoryName = t.categories?.name || t.category || (isTransfer ? 'Transferencia' : 'General');
        const accountName = accounts.find(a => a.id === t.account_id)?.name || t.accounts?.name || 'Cuenta';
        const destinationName = t.related_account_id
            ? accounts.find(a => a.id === t.related_account_id)?.name || 'Cuenta destino'
            : null;
        // Agrupado por categoría, el nombre de la categoría ya está en la cabecera: se muestra el concepto + fecha.
        const title = groupBy === 'category'
            ? (t.description?.trim() || categoryName)
            : (isTransfer ? categoryName : categoryAndTitle(categoryName, t.description));
        let subtitle = isTransfer && destinationName ? `${accountName} -> ${destinationName}` : accountName;
        if (t.type === 'expense' && sharedPart(t) > 0) subtitle += ` · Tu parte ${formatCurrency(netAmount(t))}`;
        else if (isReimbursement(t)) subtitle += ' · Reembolso';
        const dateLabel = format(parseISO(t.transaction_date), 'd MMM', { locale: es });
        return { title, subtitle: groupBy === 'category' ? `${dateLabel} · ${subtitle}` : subtitle };
    };

    return (
        <div className="min-h-screen bg-background pb-32 md:pb-8">
            {/* Header */}
            <div className="sticky top-0 z-30 md:max-lg:static glass-nav border-b px-5 py-4">
                <div className="max-w-6xl mx-auto">
                    <div className="flex items-center justify-between mb-4">
                        <h1 className="text-xl font-bold text-foreground">Transacciones</h1>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setIsImportModalOpen(true)}
                                className="p-2 text-muted-foreground hover:bg-muted rounded-xl transition-colors"
                                title="Importar"
                            >
                                <Database className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setIsSearchOpen(!isSearchOpen)}
                                className={`p-2 rounded-xl transition-colors ${isSearchOpen ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                            >
                                {isSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
                            </button>
                        </div>
                    </div>

                    {/* Search bar (expandible) */}
                    <AnimatePresence initial={false}>
                        {isSearchOpen && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden"
                            >
                                <div className="relative mb-4">
                                    <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        type="text"
                                        placeholder="Buscar transacciones..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-card border border-border rounded-xl pl-10 pr-10 py-3 outline-none text-sm font-medium text-foreground placeholder-muted-foreground focus:border-primary/40"
                                        autoFocus
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted-foreground hover:bg-muted transition-colors"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Selector temporal + segmented control de tipo */}
                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide -mx-5 px-5 md:mx-0 md:px-0">
                        {/* Selector de mes: sin drag propio (el swipe vive en la tarjeta de resumen);
                            el cruce de texto ocurre solo dentro del botón, al pulsar las flechas. */}
                        <div className="flex items-center gap-1 bg-card border border-border rounded-xl px-1 py-1 shrink-0">
                            {viewMode === 'month' && (
                                <button onClick={() => navigateMonth(-1)} className="p-1.5 hover:bg-muted rounded-lg">
                                    <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                                </button>
                            )}
                            <button
                                onClick={() => setIsPeriodSheetOpen(true)}
                                className="relative h-7 min-w-[92px] overflow-hidden px-2 text-center hover:text-primary transition-colors"
                            >
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.span
                                        key={periodValue}
                                        initial={{ opacity: 0, x: monthDirection * 14 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: monthDirection * -14 }}
                                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                        className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-sm font-semibold text-foreground capitalize"
                                    >
                                        {viewMode === 'all' ? 'Todo el histórico' : format(currentDate, 'MMM yyyy', { locale: es })}
                                    </motion.span>
                                </AnimatePresence>
                            </button>
                            {viewMode === 'month' && (
                                <button onClick={() => navigateMonth(1)} className="p-1.5 hover:bg-muted rounded-lg">
                                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                </button>
                            )}
                        </div>

                        <div className="relative flex items-center bg-muted rounded-xl p-1 ml-auto shrink-0">
                            {TYPE_SEGMENTS.map((seg) => (
                                <button
                                    key={seg.value}
                                    onClick={() => setTypeFilter(seg.value)}
                                    className={cn(
                                        'relative min-w-[48px] sm:min-w-[64px] rounded-lg px-2 py-1 sm:py-1.5 text-xs sm:text-sm font-semibold transition-colors',
                                        typeFilter === seg.value ? 'text-foreground' : 'text-muted-foreground'
                                    )}
                                >
                                    {typeFilter === seg.value && (
                                        <motion.span
                                            layoutId="txn-type-segment"
                                            className="absolute inset-0 rounded-lg bg-card shadow-sm"
                                            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                        />
                                    )}
                                    <span className="relative z-10">{seg.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="px-5 max-w-6xl mx-auto empty:hidden">
                <PendingBanner className="mt-4" />
            </div>

            <motion.div
                key={`${periodValue}-${typeFilter}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="px-5 space-y-6 max-w-6xl mx-auto"
            >
                {/* Summary Card: también admite swipe horizontal para cambiar de mes */}
                <motion.div
                    className="bg-card rounded-2xl border border-border p-5 mt-2"
                    drag={viewMode === 'month' ? 'x' : false}
                    dragDirectionLock
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.5}
                    onDragEnd={handleMonthSwipeEnd}
                    style={{ touchAction: 'pan-y' }}
                >
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Balance del período</p>
                            <p className="text-3xl font-bold tabular-nums text-foreground">{formatCurrency(totalIncome - totalExpense)}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="flex-1 rounded-xl bg-secondary-500/10 px-3 py-2">
                            <p className="text-[10px] text-secondary-600 dark:text-secondary-400 font-semibold uppercase">Ingresos</p>
                            <p className="text-lg font-semibold tabular-nums text-secondary-700 dark:text-secondary-400">+{formatCurrency(totalIncome)}</p>
                        </div>
                        <div className="flex-1 rounded-xl bg-accent-500/10 px-3 py-2">
                            <p className="text-[10px] text-accent-600 dark:text-accent-400 font-semibold uppercase">Gastos</p>
                            <p className="text-lg font-semibold tabular-nums text-accent-700 dark:text-accent-400">{formatCurrency(totalExpense > 0 ? -totalExpense : 0)}</p>
                        </div>
                    </div>
                </motion.div>

                {/* Transaction List */}
                <div className="space-y-5">
                    {/* Vista: lista/galería y agrupación por fecha/categoría (se recuerda en este dispositivo) */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center bg-muted rounded-xl p-1">
                            {GROUP_SEGMENTS.map(seg => (
                                <button
                                    key={seg.value}
                                    onClick={() => changeGroupBy(seg.value)}
                                    className={cn(
                                        'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                                        groupBy === seg.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                    )}
                                >
                                    {seg.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center bg-muted rounded-xl p-1">
                            {([['list', List, 'Lista'], ['grid', LayoutGrid, 'Galería']] as const).map(([value, Icon, label]) => (
                                <button
                                    key={value}
                                    onClick={() => changeLayout(value)}
                                    aria-label={label}
                                    title={label}
                                    className={cn(
                                        'rounded-lg px-2.5 py-1 transition-colors',
                                        layout === value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                    )}
                                >
                                    <Icon className="w-4 h-4" />
                                </button>
                            ))}
                        </div>
                    </div>

                    {sections.length === 0 ? (
                        <div className="text-center py-16 bg-card rounded-xl border border-border">
                            <p className="text-muted-foreground text-sm">No hay transacciones</p>
                        </div>
                    ) : (
                        sections.map(section => {
                            const sectionNet = section.items.reduce((a, t) => a + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
                            return (
                            <div key={section.key}>
                                <div className="flex items-center justify-between mb-2 mx-1 gap-2">
                                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide truncate">
                                        {section.title}
                                        {groupBy === 'category' && <span className="ml-1.5 normal-case font-medium">· {section.items.length}</span>}
                                    </h3>
                                    {groupBy === 'category' && sectionNet !== 0 && (
                                        <span className="text-xs font-semibold tabular-nums text-foreground shrink-0">
                                            {sectionNet > 0 ? '+' : ''}{formatCurrency(sectionNet)}
                                        </span>
                                    )}
                                </div>

                                {layout === 'grid' ? (
                                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        {section.items.map(t => {
                                            const { title, subtitle } = txLabels(t);
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => setEditingTransaction(t)}
                                                    disabled={deletingId === t.id}
                                                    className="bg-card rounded-xl border border-border p-3 text-left flex flex-col gap-2 min-w-0 transition-transform active:scale-[0.98] hover:bg-muted/40 disabled:opacity-50"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        {renderIcon(t, 'sm')}
                                                        <p className={cn('font-semibold text-sm tabular-nums', amountClass(t))}>
                                                            {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                                                        </p>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-foreground text-sm truncate">{title}</p>
                                                        <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                <div className="bg-card rounded-xl border border-border overflow-hidden divide-y divide-border">
                                    {section.items.map((t, idx, arr) => {
                                        const { title, subtitle } = txLabels(t);
                                        const edge = arr.length === 1 ? 'both' : idx === 0 ? 'top' : idx === arr.length - 1 ? 'bottom' : 'none';

                                        return (
                                            <SwipeActionRow
                                                key={t.id}
                                                onEdit={() => setEditingTransaction(t)}
                                                onDelete={() => handleDeleteTransaction(t)}
                                                disabled={deletingId === t.id}
                                                edge={edge}
                                                className="bg-card px-4 py-3 flex items-center gap-3"
                                            >
                                                {renderIcon(t)}

                                                {/* Details */}
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium text-foreground text-sm truncate">{title}</p>
                                                    <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
                                                </div>

                                                {/* Amount */}
                                                <p className={cn('font-semibold text-sm tabular-nums shrink-0', amountClass(t))}>
                                                    {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                                                </p>
                                            </SwipeActionRow>
                                        );
                                    })}
                                </div>
                                )}
                            </div>
                            );
                        })
                    )}

                    {/* Acceso rápido al mes anterior: evita volver arriba para seguir explorando */}
                    {viewMode === 'month' && (
                        <button
                            onClick={() => navigateMonth(-1)}
                            className="w-full flex items-center justify-center gap-1.5 py-3 rounded-xl border border-dashed border-border text-xs font-semibold text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-muted/40 transition-colors"
                        >
                            Ver movimientos de {format(subMonths(currentDate, 1), 'MMMM', { locale: es })}
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </motion.div>

            {/* Period SelectSheet */}
            <SelectSheet
                options={periodOptions}
                value={periodValue}
                onValueChange={handlePeriodSelect}
                title="Selecciona un período"
                hideTrigger
                open={isPeriodSheetOpen}
                onOpenChange={setIsPeriodSheetOpen}
            />

            {/* Edit Modal */}
            {editingTransaction && editingTransaction.type === 'transfer' ? (
                <EditTransferModal
                    transaction={editingTransaction}
                    categories={categories}
                    accounts={accounts}
                    onClose={() => setEditingTransaction(null)}
                    onSaved={handleEditSaved}
                />
            ) : editingTransaction && (
                <EditTransactionModal
                    transaction={editingTransaction}
                    categories={categories}
                    accounts={accounts}
                    onClose={() => setEditingTransaction(null)}
                    onSaved={handleEditSaved}
                />
            )}

            {/* Import Modal */}
            {isImportModalOpen && (
                <ImportTransactionsModal
                    accounts={accounts}
                    categories={categories}
                    onClose={() => setIsImportModalOpen(false)}
                    onImportSuccess={() => {
                        setIsImportModalOpen(false);
                        router.refresh();
                    }}
                />
            )}
        </div>
    );
}
