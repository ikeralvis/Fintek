'use client';

import { useKeyboardInset } from '@/lib/useKeyboardInset';
import {
    X, Upload, AlertCircle, ChevronRight, ChevronLeft, Trash2, Check, FileSpreadsheet,
    ArrowLeftRight, RotateCcw, Ban, Sparkles
} from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { createClient } from '@/lib/supabase/client';
import { fetchAll } from '@/lib/supabase/fetchAll';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { useMemo, useRef, useState } from 'react';
import {
    guessCategoryName, findCategoryIdByName, isLikelyTransfer, isBizum,
} from '@/lib/utils/importCategorization';
import { categoryFromRules } from '@/lib/preferences';
import { usePreferences } from '@/lib/usePreferences';
import { parseAmount, parseDate } from '@/lib/utils/importParsing';
import { findDuplicates, DUPLICATE_WINDOW_DAYS, type DuplicateMatch, type Movement } from '@/lib/utils/importDuplicates';

type Account = { id: string; name: string };
type Category = { id: string; name: string; icon?: string; color?: string };

type TransactionPreview = {
    /** yyyy-MM-dd, o '' si no se ha podido leer: el usuario la pone antes de importar. */
    date: string;
    /** Texto original de la fecha, para enseñarlo cuando no se entiende. */
    rawDate: string;
    description: string;
    amount: number;
    type: 'expense' | 'income' | 'transfer';
    category_id: string;
    isTransfer: boolean;
    transferAccountId: string;
    /** 'out' = sale de la cuenta importada hacia transferAccountId; 'in' = entra desde transferAccountId */
    transferDirection: 'out' | 'in';
    isBizum: boolean;
    /** Movimiento ya apuntado con el que coincide, si hay alguno. */
    duplicate: DuplicateMatch | null;
    skip: boolean;
};

type Props = {
    accounts: Account[];
    categories: Category[];
    onClose: () => void;
    onImportSuccess: () => void;
    /** Todas las cuentas del usuario, usadas para elegir cuenta destino en traspasos. Si no se pasa, se usa `accounts`. */
    allAccounts?: Account[];
};

type BankFormat = {
    name: string;
    dateCol: string;
    descCol: string;
    amountCol: string;
};

const KNOWN_FORMATS: { detect: (headers: string[]) => boolean; format: BankFormat }[] = [
    {
        detect: (h) => h.some(c => /fecha/i.test(c)) && h.some(c => /concepto/i.test(c)) && h.some(c => /importe/i.test(c)) && h.some(c => /saldo posterior/i.test(c)),
        format: { name: 'Laboral Kutxa', dateCol: 'Fecha', descCol: 'Concepto', amountCol: 'Importe' }
    },
    {
        detect: (h) => h.some(c => /fecha/i.test(c)) && h.some(c => /concepto/i.test(c)) && h.some(c => /importe/i.test(c)),
        format: { name: 'Kutxabank / Genérico', dateCol: 'fecha', descCol: 'concepto', amountCol: 'importe' }
    },
];

function autoDetectFormat(headers: string[]): BankFormat | null {
    const normalized = headers.map(h => (h || '').toString().trim());
    for (const known of KNOWN_FORMATS) {
        if (known.detect(normalized)) {
            const dateCol = normalized.find(h => /^fecha$/i.test(h)) || normalized.find(h => /fecha/i.test(h)) || '';
            const descCol = normalized.find(h => /concepto/i.test(h)) || '';
            const amountCol = normalized.find(h => /importe/i.test(h)) || '';
            return { name: known.format.name, dateCol, descCol, amountCol };
        }
    }
    return null;
}

/** Filas incluidas a las que les falta algo. */
const needsReview = (p: TransactionPreview) =>
    !p.skip && (!p.date || p.duplicate?.level === 'possible' || (p.type !== 'transfer' && !p.category_id) || (p.isTransfer && !p.transferAccountId));

export default function ImportTransactionsModal({ accounts, categories, onClose, onImportSuccess, allAccounts }: Props) {
    const supabase = createClient();
    const destinationAccounts = allAccounts || accounts;
    useKeyboardInset();
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id || '');
    const [loading, setLoading] = useState(false);
    const [detectedBank, setDetectedBank] = useState<string | null>(null);

    const [headers, setHeaders] = useState<string[]>([]);
    const [rawData, setRawData] = useState<any[]>([]);
    const [mapping, setMapping] = useState({ date: '', description: '', amount: '' });
    const { preferences } = usePreferences();

    const [previews, setPreviews] = useState<TransactionPreview[]>([]);
    const [importing, setImporting] = useState(false);
    const [importError, setImportError] = useState<string | null>(null);
    const [filter, setFilter] = useState<'all' | 'review'>('all');
    const [unreadableAmounts, setUnreadableAmounts] = useState(0);

    const fileInputRef = useRef<HTMLInputElement>(null);
    // Identifica esta importación: reintentarla no repite movimientos.
    const importIdRef = useRef('');

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) processFile(selectedFile);
    };

    const processFile = (file: File) => {
        setLoading(true);
        if (file.name.endsWith('.csv')) {
            Papa.parse(file, {
                header: false,
                skipEmptyLines: true,
                complete: (results) => {
                    const rows = results.data as string[][];
                    findHeadersAndData(rows);
                }
            });
        } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as any[][];
                findHeadersAndData(jsonData);
            };
            reader.readAsArrayBuffer(file);
        }
    };

    const findHeadersAndData = (rows: any[][]) => {
        let headerIndex = 0;
        for (let i = 0; i < Math.min(rows.length, 10); i++) {
            const row = rows[i];
            if (row && row.some(cell => typeof cell === 'string' && /fecha|concepto|importe|date|amount/i.test(cell))) {
                headerIndex = i;
                break;
            }
        }

        const foundHeaders = (rows[headerIndex] || []).map((h: any) => (h || '').toString().trim());
        const data = rows.slice(headerIndex + 1).filter(row => row && row.length > 1);

        setHeaders(foundHeaders);
        setRawData(data);

        // Auto-detect bank format
        const detected = autoDetectFormat(foundHeaders);
        if (detected) {
            setDetectedBank(detected.name);
            setMapping({
                date: detected.dateCol,
                description: detected.descCol,
                amount: detected.amountCol,
            });
            // Skip step 2, go directly to preview
            generatePreviewsFromData(foundHeaders, data, {
                date: detected.dateCol,
                description: detected.descCol,
                amount: detected.amountCol,
            });
        } else {
            setLoading(false);
            setStep(2);
        }
    };

    /** Movimientos de la cuenta (y traspasos que entran en ella) alrededor de las fechas del extracto. */
    const fetchExisting = async (dates: string[]): Promise<Movement[]> => {
        if (!dates.length) return [];
        const shift = (date: string, days: number) =>
            new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
        const from = shift(dates[0], -DUPLICATE_WINDOW_DAYS);
        const to = shift(dates[dates.length - 1], DUPLICATE_WINDOW_DAYS);

        const { data, error } = await fetchAll((a, b) => supabase
            .from('transactions')
            .select('account_id, related_account_id, type, amount, description, transaction_date')
            .or(`account_id.eq.${selectedAccountId},related_account_id.eq.${selectedAccountId}`)
            .gte('transaction_date', from)
            .lte('transaction_date', to)
            .order('id')
            .range(a, b));
        // Sin el historial completo se importaría repetido: mejor parar.
        if (error) throw error;

        return data.map(t => ({
            date: t.transaction_date.slice(0, 10),
            amount: Math.abs(Number(t.amount)),
            direction: t.account_id !== selectedAccountId || t.type === 'income' ? 'in' as const : 'out' as const,
            description: t.description || '',
        }));
    };

    const generatePreviewsFromData = async (hdrs: string[], data: any[][], map: { date: string; description: string; amount: string }) => {
        setLoading(true);
        try {
            // Histórico de descripciones ya categorizadas por el usuario (aprendizaje simple)
            const { data: history } = await supabase
                .from('transactions')
                .select('description, category_id')
                .eq('account_id', selectedAccountId)
                .not('category_id', 'is', null)
                .order('transaction_date', { ascending: false })
                .limit(1000);

            const descMap = new Map<string, string>();
            history?.forEach(t => {
                const text = t.description?.toLowerCase();
                // De más reciente a más antiguo: manda la última categoría usada.
                if (text && t.category_id && !descMap.has(text)) descMap.set(text, t.category_id);
            });

            const dateIdx = hdrs.findIndex(h => h.toLowerCase() === map.date.toLowerCase());
            const descIdx = hdrs.findIndex(h => h.toLowerCase() === map.description.toLowerCase());
            const amountIdx = hdrs.findIndex(h => h.toLowerCase() === map.amount.toLowerCase());

            let unreadable = 0;
            const newPreviews: TransactionPreview[] = data
                .filter(row => Array.isArray(row) && row.length > Math.max(dateIdx, descIdx, amountIdx))
                .map(row => {
                    const rawAmount = amountIdx >= 0 ? row[amountIdx] : null;
                    const parsedAmount = parseAmount(rawAmount);
                    if (parsedAmount === null && String(rawAmount ?? '').trim()) unreadable++;
                    const amount = parsedAmount ?? 0;
                    const description = (descIdx >= 0 ? (row[descIdx] || '').toString().trim() : '') || 'Sin descripción';
                    const rawDate = dateIdx >= 0 ? row[dateIdx] : null;
                    const date = parseDate(rawDate) ?? '';
                    const descLower = description.toLowerCase();

                    const transferCandidate = isLikelyTransfer(description);
                    const bizum = isBizum(description);

                    // 1) Reglas de palabras clave por comercio/tipo de movimiento (incluye
                    //    categorías propias de traspaso como Redondeo/Aportacion mensual/Transferencia)
                    // 2) Histórico de transacciones ya categorizadas manualmente por el usuario
                    // 3) Sin categorizar (el usuario decide en el preview)
                    const { autoCategory } = preferences.suggestions;
                    let categoryId = (autoCategory && categoryFromRules(description, preferences.rules, categories)) || '';
                    const guessedName = autoCategory && !categoryId ? guessCategoryName(description) : null;
                    if (guessedName) {
                        categoryId = findCategoryIdByName(categories, guessedName) || '';
                    }
                    if (autoCategory && !categoryId && !bizum && !transferCandidate) {
                        for (const [key, catId] of descMap.entries()) {
                            if (descLower.includes(key) || key.includes(descLower)) {
                                categoryId = catId;
                                break;
                            }
                        }
                    }

                    return {
                        date,
                        rawDate: String(rawDate ?? '').trim(),
                        description,
                        amount: Math.abs(amount),
                        type: transferCandidate ? 'transfer' as const : (amount >= 0 ? 'income' as const : 'expense' as const),
                        category_id: categoryId,
                        isTransfer: transferCandidate,
                        transferAccountId: '',
                        // importe negativo = sale de esta cuenta ("out"); positivo = entra a esta cuenta ("in")
                        transferDirection: amount < 0 ? 'out' as const : 'in' as const,
                        isBizum: bizum,
                        duplicate: null,
                        skip: false,
                    };
                })
                .filter(p => p.amount > 0);

            const matches = findDuplicates(
                newPreviews.map(p => ({ date: p.date, amount: p.amount, direction: p.transferDirection, description: p.description })),
                await fetchExisting(newPreviews.map(p => p.date).filter(Boolean).sort()),
            );
            newPreviews.forEach((p, i) => {
                p.duplicate = matches[i];
                p.skip = matches[i]?.level === 'exact';
            });

            importIdRef.current = crypto.randomUUID();
            setImportError(null);
            setPreviews(newPreviews);
            setUnreadableAmounts(unreadable);
            setStep(3);
        } catch (err) {
            console.error(err);
            setImportError('No se pudo comprobar lo que ya tienes apuntado. Vuelve a intentarlo.');
        } finally {
            setLoading(false);
        }
    };

    const generatePreviews = () => {
        generatePreviewsFromData(headers, rawData, mapping);
    };

    const updatePreview = (idx: number, patch: Partial<TransactionPreview>) => {
        setPreviews(prev => prev.map((p, i) => i === idx ? { ...p, ...patch } : p));
    };

    const toggleTransfer = (idx: number) => {
        setPreviews(prev => prev.map((p, i) => {
            if (i !== idx) return p;
            const isTransfer = !p.isTransfer;
            return {
                ...p,
                isTransfer,
                type: isTransfer ? 'transfer' : (p.type === 'transfer' ? 'expense' : p.type),
            };
        }));
    };

    // Aplica una misma cuenta destino a todas las filas de traspaso que aún no la tengan
    // (útil para el redondeo automático, que genera muchas filas idénticas)
    const applyAccountToAllTransfers = (accountId: string) => {
        setPreviews(prev => prev.map(p => p.isTransfer && !p.skip ? { ...p, transferAccountId: accountId } : p));
    };

    const stats = useMemo(() => {
        const active = previews.filter(p => !p.skip);
        return {
            income: active.filter(p => p.type === 'income').reduce((s, p) => s + p.amount, 0),
            expense: active.filter(p => p.type === 'expense').reduce((s, p) => s + p.amount, 0),
            transfers: active.filter(p => p.type === 'transfer').length,
            needsReview: active.filter(p => p.type !== 'transfer' && !p.category_id).length,
            possibleDuplicates: active.filter(p => p.duplicate?.level === 'possible').length,
            missingDate: active.filter(p => !p.date).length,
            toReview: previews.filter(needsReview).length,
        };
    }, [previews]);

    const visiblePreviews = useMemo(() => {
        if (filter === 'all') return previews;
        return previews.filter(p => p.duplicate || needsReview(p));
    }, [previews, filter]);

    const handleImport = async () => {
        setImporting(true);
        setImportError(null);
        try {
            const rows = previews.filter(p => !p.skip).map(p => {
                const isTransfer = p.isTransfer && !!p.transferAccountId;
                return {
                    amount: p.amount,
                    date: p.date,
                    description: p.description,
                    category_id: p.category_id || null,
                    // fila marcada como traspaso pero sin cuenta destino elegida: se importa
                    // según el signo original en vez de bloquear la importación
                    type: isTransfer ? 'transfer' : p.type === 'transfer' ? (p.transferDirection === 'out' ? 'expense' : 'income') : p.type,
                    other_account_id: isTransfer ? p.transferAccountId : null,
                    direction: p.transferDirection,
                };
            });

            // Todo o nada: si falla una fila no se guarda ninguna.
            const { error } = await supabase.rpc('import_movements', {
                p_import_id: importIdRef.current,
                p_account_id: selectedAccountId,
                p_rows: rows,
            });
            if (error) {
                throw new Error(error.code === 'PGRST202'
                    ? 'Falta ejecutar sql/import_and_payment_inbox.sql en Supabase.'
                    : error.message);
            }

            onImportSuccess();
            onClose();
        } catch (err: any) {
            console.error(err);
            setImportError(`${err.message || 'Error al importar'} No se ha guardado nada.`);
        } finally {
            setImporting(false);
        }
    };

    const activeCount = previews.filter(p => !p.skip).length;

    return (
        <div className="fixed inset-x-0 top-[var(--vvt,0px)] z-[100] flex h-[var(--vvh,100dvh)] items-end md:items-center justify-center">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

            <div className="relative w-full max-w-lg md:max-w-3xl mx-0 md:mx-4 bg-card rounded-t-2xl md:rounded-2xl max-h-[92%] flex flex-col shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="px-5 py-4 border-b border-border flex items-center justify-between shrink-0">
                    <div>
                        <h2 className="text-base font-semibold text-foreground">Importar Movimientos</h2>
                        <p className="text-xs text-muted-foreground">
                            Paso {step}/3
                            {detectedBank && step === 3 && <span className="text-emerald-600 dark:text-emerald-400 font-medium ml-1">· {detectedBank} detectado</span>}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-xl">
                        <X className="w-5 h-5 text-muted-foreground" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                    {/* STEP 1: Account + File */}
                    {step === 1 && (
                        <div className="space-y-5">
                            <div>
                                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Cuenta de destino</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {accounts.map(acc => (
                                        <button
                                            key={acc.id}
                                            onClick={() => setSelectedAccountId(acc.id)}
                                            className={`p-3 rounded-xl border text-left text-sm font-medium transition-all flex items-center gap-3 ${
                                                selectedAccountId === acc.id
                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                    : 'border-border text-foreground hover:border-ring/50'
                                            }`}
                                        >
                                            {selectedAccountId === acc.id && <Check className="w-4 h-4 shrink-0" />}
                                            {acc.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Archivo (CSV o Excel)</label>
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="border-2 border-dashed border-border rounded-2xl p-8 flex flex-col items-center gap-3 hover:bg-muted hover:border-ring/50 transition-all cursor-pointer"
                                >
                                    <div className="w-12 h-12 bg-muted rounded-xl flex items-center justify-center">
                                        <FileSpreadsheet className="w-6 h-6 text-muted-foreground" />
                                    </div>
                                    <div className="text-center">
                                        <p className="text-sm font-medium text-foreground">Subir extracto bancario</p>
                                        <p className="text-xs text-muted-foreground mt-1">CSV, XLS, XLSX · Kutxabank, Laboral Kutxa, etc.</p>
                                    </div>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        accept=".csv,.xlsx,.xls"
                                    />
                                </div>
                            </div>

                            {loading && (
                                <div className="text-center py-4">
                                    <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                                    <p className="text-xs text-muted-foreground mt-2">Analizando archivo...</p>
                                </div>
                            )}
                        </div>
                    )}

                    {step !== 3 && importError && (
                        <p role="alert" className="mt-3 text-xs text-rose-600 dark:text-rose-400 font-medium">{importError}</p>
                    )}

                    {/* STEP 2: Manual mapping (only if auto-detect fails) */}
                    {step === 2 && (
                        <div className="space-y-5">
                            <div className="bg-amber-500/10 rounded-xl p-3 flex items-start gap-2 border border-amber-500/20">
                                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                                    {rawData.length} filas detectadas. Indica qué columna corresponde a cada campo.
                                </p>
                            </div>

                            <div className="space-y-3 md:grid md:grid-cols-3 md:gap-3 md:space-y-0">
                                {[
                                    { key: 'date', label: 'Fecha' },
                                    { key: 'description', label: 'Concepto' },
                                    { key: 'amount', label: 'Importe' },
                                ].map(({ key, label }) => (
                                    <div key={key}>
                                        <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">{label}</label>
                                        <select
                                            value={(mapping as any)[key]}
                                            onChange={(e) => setMapping(prev => ({ ...prev, [key]: e.target.value }))}
                                            className="w-full p-3 bg-muted border border-border rounded-xl text-sm font-medium"
                                        >
                                            <option value="">Selecciona columna...</option>
                                            {headers.map(h => <option key={h} value={h}>{h}</option>)}
                                        </select>
                                    </div>
                                ))}
                            </div>

                            {/* Preview of raw data */}
                            <div className="bg-muted rounded-xl p-3 border border-border overflow-x-auto">
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-2">Vista previa</p>
                                <table className="w-full text-[10px] text-muted-foreground">
                                    <thead>
                                        <tr>{headers.map((h, i) => <th key={i} className="text-left p-1 border-b border-border font-semibold">{h}</th>)}</tr>
                                    </thead>
                                    <tbody>
                                        {rawData.slice(0, 3).map((row, ri) => (
                                            <tr key={ri}>
                                                {Array.isArray(row) && row.map((cell: any, ci: number) => (
                                                    <td key={ci} className="p-1 truncate max-w-[80px]">{cell != null ? String(cell) : ''}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <button
                                onClick={generatePreviews}
                                disabled={!mapping.date || !mapping.description || !mapping.amount || loading}
                                className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm disabled:bg-muted disabled:text-muted-foreground transition-colors flex items-center justify-center gap-2"
                            >
                                {loading ? 'Procesando...' : 'Continuar'} {!loading && <ChevronRight className="w-4 h-4" />}
                            </button>
                        </div>
                    )}

                    {/* STEP 3: Preview + Import */}
                    {step === 3 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-foreground">{activeCount} de {previews.length} movimientos</p>
                                <button onClick={() => setStep(2)} className="text-xs font-medium text-muted-foreground hover:text-foreground">
                                    Editar mapeo
                                </button>
                            </div>

                            {/* Summary */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                <div className="bg-emerald-500/10 rounded-xl p-3 text-center border border-emerald-500/20">
                                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase">Ingresos</p>
                                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">+{stats.income.toFixed(2)}€</p>
                                </div>
                                <div className="bg-rose-500/10 rounded-xl p-3 text-center border border-rose-500/20">
                                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold uppercase">Gastos</p>
                                    <p className="text-sm font-bold text-rose-700 dark:text-rose-400">-{stats.expense.toFixed(2)}€</p>
                                </div>
                                <div className="bg-blue-500/10 rounded-xl p-3 text-center border border-blue-500/20">
                                    <p className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold uppercase">Traspasos</p>
                                    <p className="text-sm font-bold text-blue-700 dark:text-blue-300">{stats.transfers}</p>
                                </div>
                                <div className="bg-amber-500/10 rounded-xl p-3 text-center border border-amber-500/20">
                                    <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold uppercase">Por revisar</p>
                                    <p className="text-sm font-bold text-amber-700 dark:text-amber-400">{stats.toReview}</p>
                                </div>
                            </div>

                            {(stats.missingDate > 0 || unreadableAmounts > 0 || stats.possibleDuplicates > 0) && (
                                <div role="alert" className="bg-amber-500/10 rounded-xl p-3 flex items-start gap-2 border border-amber-500/20">
                                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    <div className="text-xs text-amber-800 dark:text-amber-300 font-medium space-y-1">
                                        {stats.missingDate > 0 && (
                                            <p>{stats.missingDate} {stats.missingDate === 1 ? 'fila tiene una fecha que no se entiende. Pon la fecha o exclúyela' : 'filas tienen una fecha que no se entiende. Pon las fechas o exclúyelas'} para importar.</p>
                                        )}
                                        {stats.possibleDuplicates > 0 && (
                                            <p>{stats.possibleDuplicates} {stats.possibleDuplicates === 1 ? 'fila puede estar ya apuntada. Mírala' : 'filas pueden estar ya apuntadas. Míralas'} en «Por revisar».</p>
                                        )}
                                        {unreadableAmounts > 0 && (
                                            <p>{unreadableAmounts} {unreadableAmounts === 1 ? 'fila se ha dejado fuera porque no se entiende su importe' : 'filas se han dejado fuera porque no se entiende su importe'}.</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Filter tabs */}
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setFilter('all')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filter === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                                >
                                    Todos ({previews.length})
                                </button>
                                <button
                                    onClick={() => setFilter('review')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${filter === 'review' ? 'bg-amber-500 text-white' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    Por revisar ({stats.toReview})
                                </button>
                            </div>

                            {/* Bulk destination account for transfer rows (redondeo, aportaciones...) */}
                            {stats.transfers > 0 && (
                                <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-2.5 flex items-center gap-2 flex-wrap">
                                    <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                    <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300 shrink-0">Aplicar cuenta a los {stats.transfers} traspasos:</p>
                                    <select
                                        onChange={(e) => e.target.value && applyAccountToAllTransfers(e.target.value)}
                                        defaultValue=""
                                        className="text-[11px] font-medium rounded-lg px-2 py-1 border border-blue-500/30 bg-card text-blue-700 dark:text-blue-300 flex-1 min-w-[140px]"
                                    >
                                        <option value="">Elige cuenta...</option>
                                        {destinationAccounts.filter(a => a.id !== selectedAccountId).map(a => (
                                            <option key={a.id} value={a.id}>{a.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* List */}
                            <div className="space-y-1.5 max-h-[42vh] overflow-y-auto">
                                {visiblePreviews.length === 0 && (
                                    <p className="text-center text-xs text-muted-foreground py-6">Nada que revisar aquí</p>
                                )}
                                {visiblePreviews.map((p) => {
                                    const idx = previews.indexOf(p);
                                    const category = categories.find(c => c.id === p.category_id);
                                    const needsCategory = p.type !== 'transfer' && !p.category_id;
                                    const needsAccount = p.isTransfer && !p.transferAccountId;
                                    const needsDate = !p.date;

                                    return (
                                        <div
                                            key={idx}
                                            className={`p-2.5 rounded-xl border transition-all ${
                                                p.skip ? 'bg-muted border-border opacity-50' :
                                                needsCategory || needsAccount || needsDate ? 'bg-amber-500/10 border-amber-500/30' :
                                                'bg-muted border-transparent hover:border-ring/50 hover:bg-card'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-lg bg-card flex items-center justify-center shrink-0 border border-border">
                                                    {p.isTransfer ? (
                                                        <ArrowLeftRight className="w-4 h-4 text-blue-500" />
                                                    ) : (
                                                        <CategoryIcon
                                                            name={category?.icon}
                                                            className="w-4 h-4"
                                                            style={{ color: category?.color }}
                                                        />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="text-xs font-medium text-foreground truncate">{p.description}</p>
                                                        {p.isBizum && !p.isTransfer && (
                                                            <span className="text-[9px] font-bold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded shrink-0">BIZUM</span>
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] text-muted-foreground">{p.date || `Fecha no reconocida: “${p.rawDate || 'vacía'}”`}
                                                        {p.duplicate && <span className="text-[9px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded ml-1.5">{p.duplicate.level === 'exact' ? 'DUPLICADO' : '¿DUPLICADO?'}</span>}
                                                    </p>
                                                    {p.duplicate && (
                                                        <p className="text-[10px] text-amber-600 dark:text-amber-400 truncate">
                                                            Ya tienes: {p.duplicate.existing.description || 'Sin concepto'} · {p.duplicate.existing.date}
                                                        </p>
                                                    )}
                                                </div>
                                                <p className={`text-xs font-bold shrink-0 ${p.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : p.type === 'transfer' ? 'text-blue-600 dark:text-blue-400' : 'text-foreground'}`}>
                                                    {p.type === 'income' ? '+' : p.type === 'transfer' ? '' : '-'}{p.amount.toFixed(2)}€
                                                </p>
                                                <button
                                                    onClick={() => updatePreview(idx, { skip: !p.skip })}
                                                    title={p.skip ? 'Incluir' : 'Excluir de la importación'}
                                                    className={`p-1.5 rounded-lg shrink-0 transition-all ${p.skip ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10' : 'text-muted-foreground/60 hover:text-rose-500 hover:bg-rose-500/10'}`}
                                                >
                                                    {p.skip ? <RotateCcw className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                                                </button>
                                            </div>

                                            {!p.skip && (
                                                <div className="mt-2 pl-[42px] flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        onClick={() => toggleTransfer(idx)}
                                                        className={`text-[10px] font-semibold px-2 py-1 rounded-lg flex items-center gap-1 transition-colors ${
                                                            p.isTransfer ? 'bg-blue-600 text-white' : 'bg-card border border-border text-muted-foreground'
                                                        }`}
                                                    >
                                                        <ArrowLeftRight className="w-3 h-3" /> Traspaso
                                                    </button>

                                                    {(needsDate || !parseDate(p.rawDate)) && (
                                                        <input
                                                            type="date"
                                                            aria-label={`Fecha de ${p.description}`}
                                                            value={p.date}
                                                            onChange={(e) => updatePreview(idx, { date: e.target.value })}
                                                            className={`text-[11px] font-medium rounded-lg px-2 py-1 border ${needsDate ? 'border-amber-500/50 bg-card text-amber-700 dark:text-amber-400' : 'border-border bg-card text-muted-foreground'}`}
                                                        />
                                                    )}

                                                    <select
                                                        value={p.category_id}
                                                        onChange={(e) => updatePreview(idx, { category_id: e.target.value })}
                                                        className={`text-[11px] font-medium rounded-lg px-2 py-1 border ${needsCategory ? 'border-amber-500/50 bg-card text-amber-700 dark:text-amber-400' : 'border-border bg-card text-muted-foreground'}`}
                                                    >
                                                        <option value="">Sin categoría...</option>
                                                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                                    </select>

                                                    {p.isTransfer ? (
                                                        <>
                                                            <button
                                                                onClick={() => updatePreview(idx, { transferDirection: p.transferDirection === 'out' ? 'in' : 'out' })}
                                                                title="Cambiar dirección del traspaso"
                                                                className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-border bg-card text-muted-foreground"
                                                            >
                                                                {p.transferDirection === 'out' ? 'Sale de esta cuenta' : 'Entra a esta cuenta'}
                                                            </button>
                                                            <select
                                                                value={p.transferAccountId}
                                                                onChange={(e) => updatePreview(idx, { transferAccountId: e.target.value })}
                                                                className={`text-[11px] font-medium rounded-lg px-2 py-1 border ${needsAccount ? 'border-amber-500/50 bg-card text-amber-700 dark:text-amber-400' : 'border-border bg-card text-muted-foreground'}`}
                                                            >
                                                                <option value="">{p.transferDirection === 'out' ? 'Cuenta destino...' : 'Cuenta origen...'}</option>
                                                                {destinationAccounts.filter(a => a.id !== selectedAccountId).map(a => (
                                                                    <option key={a.id} value={a.id}>{a.name}</option>
                                                                ))}
                                                            </select>
                                                        </>
                                                    ) : (
                                                        <button
                                                            onClick={() => updatePreview(idx, { type: p.type === 'income' ? 'expense' : 'income' })}
                                                            className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-border bg-card text-muted-foreground"
                                                        >
                                                            Marcar como {p.type === 'income' ? 'gasto' : 'ingreso'}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {importError && (
                                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                    <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{importError}</p>
                                </div>
                            )}

                            <button
                                onClick={handleImport}
                                disabled={importing || activeCount === 0 || stats.missingDate > 0}
                                className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm disabled:bg-muted disabled:text-muted-foreground transition-colors"
                            >
                                {importing ? 'Importando...' : stats.missingDate > 0 ? `${stats.missingDate === 1 ? 'Falta 1 fecha' : `Faltan ${stats.missingDate} fechas`}` : `Importar ${activeCount} movimientos`}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
