'use client';

import { confirmAction } from '@/components/ui/confirm-dialog';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { Plus, Pause, Play, Trash2, ChevronRight, CalendarClock, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { addMonths, format, parseISO, differenceInCalendarDays, startOfDay, startOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import CategoryIcon from '@/components/ui/CategoryIcon';
import SwipeActionRow from './SwipeActionRow';
import PaymentCalendar from './payments/PaymentCalendar';
import { PaymentRing, UpcomingMonths } from './payments/PaymentCharts';
import { Segmented } from '@/components/ui/segmented';
import { occurrencesInMonth, toMonthly } from '@/lib/paymentSchedule';
import { AmountHeroInput } from '@/components/ui/amount-hero-input';
import { AccountPickerSheet } from '@/components/ui/account-picker-sheet';
import { CategoryPickerSheet } from '@/components/ui/category-picker-sheet';
import { Modal } from '@/components/ui/modal';
import { cn, formatCurrency } from '@/lib/utils';
import {
  KNOWN_SERVICES, POPULAR_SERVICE_KEYS, matchService, suggestCategoryId, isLightColor, type KnownService,
} from '@/lib/subscriptionCatalog';
import { ServiceLogo } from '@/components/ui/service-logo';
import { invalidateHomeData } from '@/lib/useHomeData';

type Account = { id: string; name: string; current_balance?: number; banks?: { name: string; color: string; logo_url?: string | null } | null };
type Category = { id: string; name: string; icon?: string; color?: string };
type Subscription = {
  id: string;
  name: string;
  amount: number;
  billing_cycle: string;
  next_payment_date: string;
  status: string;
  account_id?: string;
  category_id?: string;
  logo_url?: string;
  type?: 'expense' | 'income' | 'transfer';
  to_account_id?: string | null;
  is_subscription?: boolean;
  created_at?: string | null;
};

type PaymentType = 'expense' | 'income' | 'transfer';
type Filter = 'all' | PaymentType;

const TYPE_OPTIONS: { value: PaymentType; label: string }[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Ahorro' },
];

const CYCLE_LABELS: Record<string, string> = {
  monthly: 'Mensual', yearly: 'Anual', weekly: 'Semanal', 'bi-weekly': 'Quincenal',
};

const CYCLE_OPTIONS = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'yearly', label: 'Anual' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'bi-weekly', label: 'Quincenal' },
];

/** Colores de respaldo para la barra de reparto cuando el pago no es de una marca conocida. */
const FALLBACK_COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#8b5cf6', '#f97316', '#84cc16'];

function relativeDay(days: number, date: Date) {
  if (days < 0) return 'Pendiente';
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days <= 7) return `En ${days} días`;
  return format(date, 'd MMM', { locale: es });
}

type Props = {
  initialSubscriptions: Subscription[];
  accounts: Account[];
  categories: Category[];
  userId: string;
};

export default function SubscriptionsPage({ initialSubscriptions, accounts, categories, userId }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState(() => ({ month: startOfMonth(new Date()), direction: 0 }));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const [showForm, setShowForm] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isTouchDevice] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);

  // Form state
  const [formName, setFormName] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formCycle, setFormCycle] = useState('monthly');
  const [formAccountId, setFormAccountId] = useState(accounts[0]?.id || '');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formNextDate, setFormNextDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formType, setFormType] = useState<PaymentType>('expense');
  const [formToAccountId, setFormToAccountId] = useState('');
  const [formIsSubscription, setFormIsSubscription] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  /** Último servicio del catálogo cuyo autocompletado ya se aplicó (para no pisar cambios del usuario). */
  const appliedServiceKey = useRef<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setFormName(''); setFormAmount(''); setFormCycle('monthly');
    setFormAccountId(accounts[0]?.id || ''); setFormCategoryId('');
    setFormNextDate(format(new Date(), 'yyyy-MM-dd'));
    setFormType('expense'); setFormToAccountId(''); setFormIsSubscription(true);
    appliedServiceKey.current = null;
  };

  const fillFormFrom = (sub: Subscription) => {
    setFormName(sub.name);
    setFormAmount(sub.amount.toString());
    setFormCycle(sub.billing_cycle);
    setFormAccountId(sub.account_id || accounts[0]?.id || '');
    setFormCategoryId(sub.category_id || '');
    setFormNextDate(sub.next_payment_date.split('T')[0]);
    setFormType(sub.type || 'expense');
    setFormToAccountId(sub.to_account_id || '');
    setFormIsSubscription(sub.is_subscription ?? true);
    appliedServiceKey.current = matchService(sub.name)?.key ?? null;
  };

  const categoriesById = useMemo(() => Object.fromEntries(categories.map(c => [c.id, c])), [categories]);
  const getCategory = (id?: string) => (id ? categoriesById[id] ?? null : null);
  const getAccountName = (id?: string | null) => (id ? accounts.find(a => a.id === id)?.name || 'Cuenta' : 'Sin cuenta');

  const typeOf = (s: Subscription): PaymentType => s.type || 'expense';
  const isSub = (s: Subscription) => typeOf(s) === 'expense' && (s.is_subscription ?? true);
  const sumMonthly = (list: Subscription[]) => list.reduce((acc, s) => acc + toMonthly(s), 0);

  const today = startOfDay(new Date());
  const daysUntil = (s: Subscription) => differenceInCalendarDays(parseISO(s.next_payment_date), today);

  const activeSubs = subscriptions.filter(s => s.status === 'active');
  const activeSubscriptions = activeSubs.filter(isSub);
  const monthlyTotal = sumMonthly(activeSubscriptions);

  const colorOf = (s: Subscription, index: number) => {
    const service = matchService(s.name);
    if (service) {
      // Ni blanco ni negro: desaparecerían en el tema claro u oscuro.
      const usable = (c: string) => !isLightColor(c) && !/^#([0-2][0-9a-f]){3}$/i.test(c);
      return [service.bg, service.fg].find(usable) ?? 'var(--muted-foreground)';
    }
    return getCategory(s.category_id)?.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
  };

  // Lo que sale cada mes (gastos y ahorro); los ingresos no son un coste.
  const outgoing = activeSubs.filter(s => typeOf(s) !== 'income');
  const slices = outgoing
    .map((s, i) => ({ id: s.id, name: s.name, value: toMonthly(s), color: colorOf(s, i) }))
    .sort((a, b) => b.value - a.value);
  const outgoingMonthly = sumMonthly(outgoing);

  const matches = (s: Subscription) => filter === 'all' || typeOf(s) === filter;
  const shown = subscriptions.filter(matches);
  const occurrences = occurrencesInMonth(shown, view.month);
  const totals = (list: typeof occurrences) => {
    const sum = (type: PaymentType) => list.filter(o => typeOf(o.sub) === type).reduce((a, o) => a + Number(o.sub.amount), 0);
    return { expense: sum('expense'), saving: sum('transfer'), income: sum('income') };
  };
  const monthTotals = totals(occurrences);
  const monthOut = monthTotals.expense + monthTotals.saving;
  const pendingOut = totals(occurrences.filter(o => !o.done));
  const upcoming = Array.from({ length: 6 }, (_, i) => {
    const month = addMonths(startOfMonth(today), i);
    const sum = totals(occurrencesInMonth(shown, month));
    return { key: format(month, 'yyyy-MM'), label: format(month, 'MMM', { locale: es }), expense: sum.expense, saving: sum.saving };
  });
  const canGoBack = view.month > startOfMonth(today);
  const move = (step: -1 | 1) => { setView(v => ({ month: addMonths(v.month, step), direction: step })); setSelectedDay(null); };
  const jumpTo = (key: string) => {
    const month = parseISO(`${key}-01`);
    setView(v => ({ month, direction: month > v.month ? 1 : -1 }));
    setSelectedDay(null);
  };

  const byNext = (a: Subscription, b: Subscription) =>
    Number(a.status !== 'active') - Number(b.status !== 'active') || a.next_payment_date.localeCompare(b.next_payment_date);
  const dayIds = selectedDay ? new Set(occurrences.filter(o => o.date === selectedDay).map(o => o.sub.id)) : null;
  const listed = shown.filter(s => !dayIds || dayIds.has(s.id)).sort(byNext);

  // ---------- Formulario ----------
  const applyService = (service: KnownService) => {
    appliedServiceKey.current = service.key;
    if (service.cycle) setFormCycle(service.cycle);
    const catId = suggestCategoryId(service, categories);
    if (catId) setFormCategoryId(prev => prev || catId);
  };

  const handleNameChange = (value: string) => {
    setFormName(value);
    if (editingSub || formType !== 'expense') return;
    const service = matchService(value);
    if (service && service.key !== appliedServiceKey.current) applyService(service);
  };

  const pickService = (service: KnownService) => {
    setFormName(service.name);
    applyService(service);
  };

  const openCreateForm = (service?: KnownService, date?: string) => {
    setEditingSub(null);
    resetForm();
    if (date) setFormNextDate(date);
    if (service) { setFormName(service.name); applyService(service); }
    setShowForm(true);
  };
  const openEditForm = (sub: Subscription) => { setEditingSub(sub); fillFormFrom(sub); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditingSub(null); };

  const handleSubmit = async () => {
    if (!formName.trim() || !formAmount || !formAccountId) return;
    if (formType === 'transfer' && (!formToAccountId || formToAccountId === formAccountId)) {
      toast.error('Elige una cuenta de destino distinta a la de origen');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        amount: Number.parseFloat(formAmount),
        billing_cycle: formCycle,
        next_payment_date: formNextDate,
        account_id: formAccountId,
        category_id: formCategoryId || null,
        type: formType,
        to_account_id: formType === 'transfer' ? formToAccountId : null,
        is_subscription: formType === 'expense' ? formIsSubscription : false,
      };

      if (editingSub) {
        const { error } = await supabase.from('subscriptions').update(payload).eq('id', editingSub.id);
        if (error) throw error;
        setSubscriptions(prev => prev.map(s => s.id === editingSub.id ? { ...s, ...payload, category_id: payload.category_id ?? undefined } : s));
        toast.success('Pago automático actualizado');
      } else {
        const { data, error } = await supabase.from('subscriptions').insert({
          user_id: userId,
          ...payload,
          status: 'active',
        }).select().single();
        if (error) throw error;
        setSubscriptions(prev => [...prev, data]);
        toast.success('Pago automático creado');
      }

      closeForm();
      invalidateHomeData();
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(editingSub ? 'Error al actualizar el pago automático' : 'Error al crear el pago automático');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    const { error } = await supabase.from('subscriptions').update({ status: newStatus }).eq('id', id);
    if (error) { toast.error('No se pudo cambiar el estado'); return; }
    setSubscriptions(prev => prev.map(s => s.id === id ? { ...s, status: newStatus } : s));
    invalidateHomeData();
    toast.success(newStatus === 'active' ? 'Pago reanudado' : 'Pago pausado');
  };

  const handleDelete = async (sub: Subscription) => {
    if (!(await confirmAction({ title: `¿Eliminar "${sub.name}"?` }))) return;
    setDeletingId(sub.id);
    try {
      const { error } = await supabase.from('subscriptions').delete().eq('id', sub.id);
      if (error) throw error;
      setSubscriptions(prev => prev.filter(s => s.id !== sub.id));
      toast.success('Pago automático eliminado');
      if (editingSub?.id === sub.id) closeForm();
      invalidateHomeData();
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Error al eliminar el pago automático');
    } finally {
      setDeletingId(null);
    }
  };

  const popularServices = POPULAR_SERVICE_KEYS.map(k => KNOWN_SERVICES.find(s => s.key === k)!).filter(Boolean);
  const isEmpty = subscriptions.length === 0;
  const formService = formType === 'expense' ? matchService(formName) : null;
  const formMonthly = formAmount ? toMonthly({ amount: Number.parseFloat(formAmount) || 0, billing_cycle: formCycle }) : 0;
  const formCategory = getCategory(formCategoryId);

  return (
    <div className="min-h-screen bg-background pb-32 md:pb-8">
      <PageHeader
        title="Pagos fijos"
        width="max-w-5xl"
        action={
          <button
            onClick={() => openCreateForm()}
            className="p-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors"
            aria-label="Añadir pago automático"
          >
            <Plus className="w-5 h-5" />
          </button>
        }
      />

      <div className="mx-auto max-w-5xl space-y-5 px-5 py-5">
        {isEmpty ? (
          /* Estado vacío: atajos a los servicios más comunes en lugar de un formulario en blanco */
          <div className="bg-card rounded-3xl border border-border p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <CalendarClock className="w-7 h-7 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Controla lo que pagas cada mes</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-sm mx-auto">
              Añade tus suscripciones, recibos y ahorro periódico. Te avisamos antes de cada cobro y verás cuánto te cuestan al año.
            </p>
            <div className="grid grid-cols-4 gap-3 max-w-sm mx-auto mb-6">
              {popularServices.map(s => (
                <button key={s.key} onClick={() => openCreateForm(s)} className="flex flex-col items-center gap-1.5 group">
                  <span className="transition-transform group-active:scale-95"><ServiceLogo name={s.name} size="lg" /></span>
                  <span className="text-[11px] font-medium text-muted-foreground truncate max-w-full">{s.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
            <button onClick={() => openCreateForm()} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold">
              Añadir otro pago
            </button>
          </div>
        ) : (
          <>
            <Segmented
              label="Qué ver"
              value={filter}
              onChange={value => { setFilter(value); setSelectedDay(null); }}
              options={[
                { value: 'all', label: 'Todo' },
                { value: 'expense', label: 'Gastos' },
                { value: 'transfer', label: 'Ahorro' },
                { value: 'income', label: 'Ingresos' },
              ]}
            />

            <section className="text-center">
              <p className="text-sm text-muted-foreground">
                {filter === 'income' ? 'Entra en ' : 'Sale en '}{format(view.month, 'MMMM', { locale: es })}
              </p>
              <motion.p
                key={`${format(view.month, 'yyyy-MM')}-${filter}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="mt-1 text-5xl font-black tracking-tight tabular-nums text-foreground"
              >
                {formatCurrency(filter === 'income' ? monthTotals.income : monthOut)}
              </motion.p>
              <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                {filter !== 'income' && <>Quedan por cobrar {formatCurrency(pendingOut.expense + pendingOut.saving)}</>}
                {filter === 'all' && monthTotals.saving > 0 && <> · {formatCurrency(monthTotals.saving)} son ahorro</>}
                {filter === 'all' && monthTotals.income > 0 && <> · entran {formatCurrency(monthTotals.income)}</>}
              </p>
            </section>

            <div className="space-y-5 md:grid md:grid-cols-12 md:items-start md:gap-5 md:space-y-0">
              <div className="min-w-0 space-y-4 md:col-span-7">
                <PaymentCalendar
                  month={view.month}
                  direction={view.direction}
                  onMove={move}
                  canGoBack={canGoBack}
                  occurrences={occurrences}
                  selected={selectedDay}
                  onSelect={setSelectedDay}
                  categoryOf={s => getCategory(s.category_id)}
                />

                <div className="flex items-center justify-between gap-3 px-1">
                  <h2 className="text-sm font-semibold text-foreground">
                    {selectedDay ? format(parseISO(selectedDay), "d 'de' MMMM", { locale: es }) : 'Tus pagos'}
                  </h2>
                  {selectedDay ? (
                    <div className="flex items-center gap-2">
                      {selectedDay >= format(today, 'yyyy-MM-dd') && (
                        <button type="button" onClick={() => openCreateForm(undefined, selectedDay)} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                          <Plus className="h-3.5 w-3.5" /> Añadir
                        </button>
                      )}
                      <button type="button" onClick={() => setSelectedDay(null)} aria-label="Ver todos" className="rounded-full bg-muted p-1.5 text-muted-foreground">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs tabular-nums text-muted-foreground">{listed.length}</span>
                  )}
                </div>

                <ul className="space-y-2">
                  <AnimatePresence mode="popLayout" initial={!reduceMotion}>
                    {listed.map((sub, i) => {
                      const days = daysUntil(sub);
                      const isPaused = sub.status === 'paused';
                      const type = typeOf(sub);
                      const share = type !== 'income' && !isPaused && outgoingMonthly > 0 ? toMonthly(sub) / outgoingMonthly : 0;
                      const detail = type === 'transfer'
                        ? `${getAccountName(sub.account_id)} → ${getAccountName(sub.to_account_id)}`
                        : getAccountName(sub.account_id);
                      return (
                        <motion.li
                          key={sub.id}
                          layout={!reduceMotion}
                          initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
                          transition={{ duration: 0.22, delay: Math.min(i, 8) * 0.03, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden rounded-2xl border border-border bg-card"
                        >
                          <SwipeActionRow onEdit={() => openEditForm(sub)} onDelete={() => handleDelete(sub)} disabled={deletingId === sub.id} edge="both">
                            {/* El atenuado de "pausado" va dentro: en la capa frontal dejaría ver las acciones de detrás. */}
                            <div className={cn('flex items-center gap-3 px-4 py-3', isPaused && 'opacity-50')}>
                              <ServiceLogo name={sub.name} category={getCategory(sub.category_id)} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-foreground">{sub.name}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  <span className={cn(!isPaused && days <= 3 && 'font-semibold text-amber-600 dark:text-amber-400')}>
                                    {isPaused ? 'Pausado' : relativeDay(days, parseISO(sub.next_payment_date))}
                                  </span>
                                  {' · '}{detail}
                                </p>
                                {share > 0 && (
                                  <span className="mt-1.5 flex items-center gap-2">
                                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                                      <motion.span
                                        className="block h-full rounded-full"
                                        style={{ backgroundColor: slices.find(x => x.id === sub.id)?.color }}
                                        initial={reduceMotion ? false : { width: 0 }}
                                        animate={{ width: `${share * 100}%` }}
                                        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                      />
                                    </span>
                                    <span className="text-[10px] tabular-nums text-muted-foreground">{formatCurrency(toMonthly(sub) * 12)}/año</span>
                                  </span>
                                )}
                              </div>
                              <div className="shrink-0 text-right">
                                <p className={cn('text-base font-bold tabular-nums', type === 'income' || type === 'transfer' ? 'text-secondary-600 dark:text-secondary-400' : 'text-foreground')}>
                                  {type === 'income' ? '+' : ''}{formatCurrency(Number(sub.amount))}
                                </p>
                                <p className="text-[10px] text-muted-foreground">{CYCLE_LABELS[sub.billing_cycle] ?? sub.billing_cycle}</p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleToggleStatus(sub.id, sub.status); }}
                                className="-mr-1.5 hidden shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted sm:block"
                                aria-label={isPaused ? `Reanudar ${sub.name}` : `Pausar ${sub.name}`}
                              >
                                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </SwipeActionRow>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
                {listed.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">{selectedDay ? 'Nada ese día' : 'Nada de este tipo'}</p>
                )}
              </div>

              <div className="space-y-5 md:col-span-5">
                <PaymentRing
                  slices={filter === 'all' || filter === 'income' ? slices : slices.filter(x => shown.some(s => s.id === x.id))}
                  caption={activeSubscriptions.length > 0 && (
                    <>Suscripciones: <span className="font-semibold tabular-nums text-foreground">{formatCurrency(monthlyTotal)}</span> al mes, {formatCurrency(monthlyTotal * 12)} al año.</>
                  )}
                />
                <UpcomingMonths months={upcoming} selected={format(view.month, 'yyyy-MM')} onSelect={jumpTo} />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Crear / editar: mismo patrón Bottom Sheet que Editar Transacción */}
      <Modal
        open={showForm}
        onClose={closeForm}
        title={editingSub ? 'Editar pago automático' : 'Nuevo pago automático'}
        className="overflow-x-hidden sm:max-w-md"
        // Radix enfoca el primer botón y le pinta el anillo: en escritorio va al nombre,
        // en táctil a ninguno para no abrir el teclado.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          if (!isTouchDevice && !editingSub) nameInputRef.current?.focus();
        }}
        footer={
            <button
              onClick={handleSubmit}
              disabled={saving || !formName.trim() || !formAmount || !formAccountId || (formType === 'transfer' && !formToAccountId)}
              className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm disabled:bg-muted disabled:text-muted-foreground transition-colors"
            >
              {saving ? 'Guardando…' : editingSub ? 'Guardar cambios' : 'Crear pago automático'}
            </button>
        }
      >
          <div className="space-y-4">
            {/* Tipo */}
            <div className="flex gap-1 p-1 bg-muted rounded-xl">
              {TYPE_OPTIONS.map(o => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setFormType(o.value)}
                  className={cn('flex-1 py-1.5 rounded-lg text-xs font-bold transition-all', formType === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {/* Nombre con vista previa del logo */}
            <div className="flex items-center gap-3">
              <ServiceLogo name={formName} category={getCategory(formCategoryId)} size="lg" />
              <input
                type="text"
                value={formName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder={formType === 'transfer' ? 'Ahorro mensual, Fondo de emergencia…' : formType === 'income' ? 'Nómina, Alquiler cobrado…' : 'Netflix, Spotify, Gimnasio…'}
                aria-label="Nombre"
                className="flex-1 min-w-0 px-4 py-3 bg-muted/60 border border-border rounded-xl text-base font-semibold text-foreground placeholder:text-muted-foreground placeholder:font-normal outline-none focus:ring-2 focus:ring-ring"
                ref={nameInputRef}
              />
            </div>

            {/* Atajos de servicios populares mientras no haya nombre */}
            {!editingSub && formType === 'expense' && !formName.trim() && (
              <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1 scrollbar-none">
                {popularServices.map(s => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => pickService(s)}
                    className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-border bg-card hover:bg-muted transition-colors shrink-0"
                  >
                    <ServiceLogo name={s.name} size="sm" />
                    <span className="text-xs font-medium text-foreground">{s.name}</span>
                  </button>
                ))}
              </div>
            )}

            {formService && !editingSub && (
              <p className="text-[11px] text-muted-foreground -mt-2">
                Reconocido como <span className="font-semibold text-foreground">{formService.name}</span>. Hemos ajustado frecuencia y categoría.
              </p>
            )}

            {/* Importe */}
            <div>
              <AmountHeroInput value={formAmount} onValueChange={setFormAmount} tone={formType} className="py-0" />
              {formMonthly > 0 && !editingSub && (formCycle !== 'monthly' || formType === 'expense') && (
                <p className="text-center text-xs text-muted-foreground tabular-nums">
                  {formCycle !== 'monthly' ? `≈ ${formatCurrency(formMonthly)} al mes` : `${formatCurrency(formMonthly * 12)} al año`}
                </p>
              )}
            </div>

            {formMonthly > 0 && editingSub && formType !== 'income' && (
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['Al mes', formatCurrency(formMonthly)],
                  ['Al año', formatCurrency(formMonthly * 12)],
                  ['De tus pagos', outgoingMonthly > 0 ? `${Math.min(100, Math.round((toMonthly(editingSub) / outgoingMonthly) * 100))} %` : '—'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-muted/60 px-2 py-2">
                    <dt className="text-[10px] text-muted-foreground">{label}</dt>
                    <dd className="text-sm font-bold tabular-nums text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {/* Frecuencia */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-muted rounded-xl" role="radiogroup" aria-label="Frecuencia">
              {CYCLE_OPTIONS.map(o => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={formCycle === o.value}
                  onClick={() => setFormCycle(o.value)}
                  className={cn('py-1.5 rounded-lg text-xs font-semibold transition-all', formCycle === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {/* Detalles: filas compactas, mismo patrón que Nueva Transacción */}
            <div className="rounded-2xl border border-border overflow-hidden divide-y divide-border">
              <AccountPickerSheet
                accounts={accounts}
                value={formAccountId}
                onValueChange={(id) => { setFormAccountId(id); if (id === formToAccountId) setFormToAccountId(''); }}
                label={formType === 'income' ? 'Se ingresa en' : formType === 'transfer' ? 'Desde' : 'Se cobra en'}
                title={formType === 'transfer' ? 'Cuenta de origen' : 'Elegir cuenta'}
              />
              {formType === 'transfer' && (
                <AccountPickerSheet
                  accounts={accounts}
                  value={formToAccountId}
                  onValueChange={setFormToAccountId}
                  label="Hacia"
                  title="Cuenta de destino"
                  excludeIds={[formAccountId]}
                />
              )}
              <button
                type="button"
                onClick={() => setIsCategorySheetOpen(true)}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-muted/60 active:bg-muted transition-colors"
              >
                <span className="text-sm text-muted-foreground shrink-0">Categoría</span>
                <span className="flex items-center gap-2 min-w-0">
                  {formCategory ? (
                    <>
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                        style={{ backgroundColor: formCategory.color ? `${formCategory.color}26` : 'var(--muted)' }}
                      >
                        <CategoryIcon name={formCategory.icon} className="w-3.5 h-3.5" style={{ color: formCategory.color || 'var(--muted-foreground)' }} />
                      </span>
                      <span className="text-sm font-semibold text-foreground truncate">{formCategory.name}</span>
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Sin categoría</span>
                  )}
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </span>
              </button>
              <label className="w-full flex items-center justify-between gap-3 px-3.5 py-2 cursor-pointer">
                <span className="text-sm text-muted-foreground shrink-0">
                  {formType === 'income' ? 'Próximo ingreso' : formType === 'transfer' ? 'Próxima vez' : 'Próximo cobro'}
                </span>
                <input
                  type="date"
                  value={formNextDate}
                  onChange={(e) => setFormNextDate(e.target.value)}
                  className="min-w-0 bg-transparent text-right text-sm font-semibold text-foreground outline-none py-1"
                />
              </label>
            </div>

            {formType === 'expense' && (
              <button
                type="button"
                role="switch"
                aria-checked={formIsSubscription}
                onClick={() => setFormIsSubscription(v => !v)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-muted/60 border border-border rounded-xl text-left"
              >
                <span>
                  <span className="block text-sm font-medium text-foreground">Es una suscripción</span>
                  <span className="block text-[11px] text-muted-foreground">Desactívalo para recibos como luz o alquiler: se cobran igual, pero no suman al total de suscripciones</span>
                </span>
                <span className={cn('w-10 h-6 rounded-full p-0.5 transition-colors shrink-0', formIsSubscription ? 'bg-primary' : 'bg-border')}>
                  <span className={cn('block w-5 h-5 rounded-full bg-white transition-transform', formIsSubscription && 'translate-x-4')} />
                </span>
              </button>
            )}


            {/* Acciones del pago existente: en escritorio no hay swipe, así que también van aquí */}
            {editingSub && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => { await handleToggleStatus(editingSub.id, editingSub.status); closeForm(); }}
                  className="flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  {editingSub.status === 'paused' ? <><Play className="w-4 h-4" /> Reanudar</> : <><Pause className="w-4 h-4" /> Pausar</>}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(editingSub)}
                  disabled={deletingId === editingSub.id}
                  className="flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-sm font-semibold text-accent-600 dark:text-accent-400 hover:bg-accent-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> Eliminar
                </button>
              </div>
            )}
          </div>
      </Modal>

      <CategoryPickerSheet
        open={isCategorySheetOpen}
        onClose={() => setIsCategorySheetOpen(false)}
        categories={categories}
        selectedId={formCategoryId}
        onSelect={setFormCategoryId}
        title="Categoría del pago"
      />
    </div>
  );
}
