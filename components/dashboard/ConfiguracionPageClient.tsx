'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  Building2, Tag, User, LogOut, Keyboard, Bell, Sun, Moon, Laptop,
  Check, Loader2, KeyRound, ChevronDown, ChevronRight, Smartphone, SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import BanksManager from './BanksManager';
import CategoriesManager from './CategoriesManager';
import NotificationSettingsManager from './NotificationSettingsManager';
import ShortcutsSettings from './ShortcutsSettings';
import PreferencesSettings from './PreferencesSettings';
import { PageHeader } from '@/components/ui/page-header';
import SecuritySettings from '@/components/security/SecuritySettings';
import { cn } from '@/lib/utils';
import { authErrorMessage } from '@/lib/authErrors';

type Tab = 'account' | 'banks' | 'categories' | 'preferences' | 'notifications' | 'shortcuts';

const SECTIONS: { id: Tab; label: string; hint: string; icon: typeof User }[] = [
  { id: 'account', label: 'Perfil y seguridad', hint: 'Nombre, contraseña, bloqueo y tema', icon: User },
  { id: 'banks', label: 'Bancos', hint: 'Tus entidades y sus logos', icon: Building2 },
  { id: 'categories', label: 'Categorías', hint: 'Nombres, iconos y colores', icon: Tag },
  { id: 'preferences', label: 'Preferencias', hint: 'Sugerencias de categoría y avisos', icon: SlidersHorizontal },
  { id: 'notifications', label: 'Notificaciones', hint: 'Qué avisos recibes', icon: Bell },
  { id: 'shortcuts', label: 'Atajos de Apple Pay', hint: 'Tus tarjetas y sus tokens', icon: Smartphone },
];

// Al pasar de oculto a visible la animación vuelve a empezar.
const ENTER = 'animate-in fade-in slide-in-from-right-4 duration-200 motion-reduce:animate-none';

const THEME_OPTIONS = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Laptop },
] as const;

type Props = {
  user: { email?: string; user_metadata?: { name?: string }; app_metadata?: { providers?: string[] } };
  userId: string;
  banks: any[];
  categories: any[];
  notificationSettings: any;
};

export default function ConfiguracionPageClient({ user, userId, banks, categories, notificationSettings }: Props) {
  // La sección va en la URL para que «atrás» funcione en el móvil. Sin sección: la lista.
  const requested = useSearchParams().get('seccion');
  const section = SECTIONS.find(x => x.id === requested);
  // En pantallas anchas siempre hay contenido al lado de la lista.
  const activeTab: Tab = section?.id ?? 'account';
  // Las secciones ya abiertas se quedan montadas para no perder lo que se ha cambiado en ellas.
  const [visited, setVisited] = useState<Tab[]>([activeTab]);
  if (!visited.includes(activeTab)) setVisited([...visited, activeTab]);
  const router = useRouter();
  // Todos los datos ya están aquí: se cambia la URL al momento y el servidor se refresca después.
  // Pedirlo en el mismo instante deja la pantalla parada hasta que responde.
  const goTo = (id?: Tab) => {
    window.history.pushState(null, '', id ? `/dashboard/configuracion?seccion=${id}` : '/dashboard/configuracion');
    window.scrollTo(0, 0);
    setTimeout(() => router.refresh(), 600);
  };
  const { theme, setTheme } = useTheme();
  // El tema solo se conoce en el cliente.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const supabase = createClient();

  // --- Nombre de perfil ---
  const [name, setName] = useState(user.user_metadata?.name || '');
  const [savingName, setSavingName] = useState(false);
  const nameChanged = name.trim() !== (user.user_metadata?.name || '') && name.trim().length > 0;

  const handleSaveName = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSavingName(true);
    const { error } = await supabase.auth.updateUser({ data: { name: trimmed } });
    setSavingName(false);
    if (error) {
      toast.error('Error al guardar el nombre: ' + error.message);
    } else {
      toast.success('Nombre actualizado');
    }
  };

  // --- Cambio de contraseña ---
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  // Con "secure password change" en Supabase, una sesión antigua pide un código enviado al correo.
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    if (needsCode && !code.trim()) {
      toast.error('Escribe el código que te hemos enviado');
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword, ...(needsCode && { nonce: code.trim() }) });
    if (error?.code === 'reauthentication_needed') {
      const { error: sendError } = await supabase.auth.reauthenticate();
      setSavingPassword(false);
      if (sendError) {
        toast.error(authErrorMessage(sendError, 'No se pudo enviar el código'));
        return;
      }
      setNeedsCode(true);
      toast.success('Te hemos enviado un código al correo');
      return;
    }
    setSavingPassword(false);
    if (error) {
      toast.error(authErrorMessage(error, 'Error al cambiar la contraseña: ' + error.message));
      return;
    }
    toast.success('Contraseña actualizada');
    setNewPassword('');
    setConfirmPassword('');
    setNeedsCode(false);
    setCode('');
    setIsPasswordOpen(false);
  };

  return (
    <>
      <PageHeader
        title={<><span className="md:hidden">{section?.label ?? 'Configuración'}</span><span className="hidden md:inline">Configuración</span></>}
        back={section ? () => goTo() : '/dashboard'}
        backLabel={section ? 'Volver a Configuración' : 'Volver al inicio'}
        hideBackOnDesktop
      />

      <div className="mx-auto max-w-5xl px-5 py-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-6">
        <nav aria-label="Secciones de configuración" className={cn('md:block', section && 'hidden')}>
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card">
            {SECTIONS.map(({ id, label, hint, icon: Icon }) => (
              <li key={id}>
                <Link
                  href={`/dashboard/configuracion?seccion=${id}`}
                  aria-current={activeTab === id ? 'page' : undefined}
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    goTo(id);
                  }}
                  className={cn('flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors active:bg-muted', activeTab === id ? 'md:bg-muted' : 'md:hover:bg-muted/50')}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground md:bg-background">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground md:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={cn('min-w-0 space-y-5 md:block', !section && 'hidden')}>
      {visited.includes('account') && (
        <div hidden={activeTab !== 'account'} className={ENTER}>
        <div className="space-y-5">
          {/* Avatar + datos de perfil */}
          <div className="bg-primary text-primary-foreground rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 bg-primary-foreground/10 rounded-xl flex items-center justify-center">
              <User className="w-6 h-6 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{user.user_metadata?.name || user.email}</p>
              <p className="text-sm text-primary-foreground/70 truncate">{user.email}</p>
            </div>
          </div>

          {/* Nombre editable */}
          <div className="bg-card rounded-2xl border border-border/60 p-4">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
              Nombre
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-muted/60 border border-border rounded-xl text-sm font-medium text-foreground placeholder-muted-foreground outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={handleSaveName}
                disabled={!nameChanged || savingName}
                className="shrink-0 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold disabled:opacity-50 transition-opacity flex items-center gap-2"
              >
                {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Guardar
              </button>
            </div>
          </div>

          {/* Cambiar contraseña: sección desplegable */}
          <div className="bg-card rounded-2xl border border-border/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsPasswordOpen(!isPasswordOpen)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-muted/60 transition-colors"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Cambiar contraseña</span>
              </div>
              <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', isPasswordOpen && 'rotate-180')} />
            </button>
            {isPasswordOpen && (
              <div className="border-t border-border p-4 space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Nueva contraseña
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    autoComplete="new-password"
                    className="w-full px-3.5 py-2.5 bg-muted/60 border border-border rounded-xl text-sm font-medium text-foreground placeholder-muted-foreground outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Repite la contraseña
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    autoComplete="new-password"
                    onKeyDown={(e) => { if (e.key === 'Enter') handleChangePassword(); }}
                    className="w-full px-3.5 py-2.5 bg-muted/60 border border-border rounded-xl text-sm font-medium text-foreground placeholder-muted-foreground outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                {needsCode && (
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                      Código del correo
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      autoComplete="one-time-code"
                      onKeyDown={(e) => { if (e.key === 'Enter') handleChangePassword(); }}
                      className="w-full px-3.5 py-2.5 bg-muted/60 border border-border rounded-xl text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleChangePassword}
                  disabled={savingPassword || !newPassword || !confirmPassword}
                  className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                >
                  {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Actualizar contraseña
                </button>
              </div>
            )}
          </div>

          <SecuritySettings
            userId={userId}
            email={user.email ?? ''}
            hasPassword={(user.app_metadata?.providers ?? []).includes('email')}
          />

          {/* Selector de tema de 3 vías */}
          <div className="bg-card rounded-2xl border border-border/60 p-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Tema</p>
            <div className="relative flex items-center bg-muted rounded-xl p-1">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                const isActive = mounted && theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTheme(value)}
                    className={cn(
                      'relative flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors',
                      isActive ? 'text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {isActive && (
                      <span className="absolute inset-0 rounded-lg bg-card shadow-sm" />
                    )}
                    <Icon className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-muted/30 border border-border/60 rounded-xl px-4 py-3 flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold">Ctrl+K</span> para búsqueda rápida desde cualquier pantalla
            </p>
          </div>

          <form action="/api/auth/signout" method="post">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-card border border-accent-500/20 text-accent-600 dark:text-accent-400 py-3.5 rounded-2xl font-semibold text-sm hover:bg-accent-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Cerrar Sesión
            </button>
          </form>
        </div>
        </div>
      )}

      {visited.includes('shortcuts') && (
        <div hidden={activeTab !== 'shortcuts'} className={ENTER}>
        <ShortcutsSettings />
        </div>
      )}

      {visited.includes('banks') && (
        <div hidden={activeTab !== 'banks'} className={ENTER}>
        <section className="bg-card rounded-2xl border border-border/60 overflow-hidden">
          <div className="flex items-center gap-3 p-5 border-b border-border/60">
            <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center">
              <Building2 className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-foreground">Entidades Bancarias</h2>
              <p className="text-xs text-muted-foreground">{banks.length} banco{banks.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <div className="p-5">
            <BanksManager initialBanks={banks} userId={userId} />
          </div>
        </section>
        </div>
      )}

      {visited.includes('categories') && (
        <div hidden={activeTab !== 'categories'} className={ENTER}>
        <section className="bg-card rounded-2xl border border-border/60 overflow-hidden">
          <div className="flex items-center gap-3 p-5 border-b border-border/60">
            <div className="w-9 h-9 bg-amber-500/10 rounded-xl flex items-center justify-center">
              <Tag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-foreground">Categorías</h2>
              <p className="text-xs text-muted-foreground">{categories.length} categoría{categories.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <div className="p-5">
            <CategoriesManager initialCategories={categories} userId={userId} />
          </div>
        </section>
        </div>
      )}

      {visited.includes('preferences') && (
        <div hidden={activeTab !== 'preferences'} className={ENTER}>
        <PreferencesSettings categories={categories} />
        </div>
      )}

      {visited.includes('notifications') && (
        <div hidden={activeTab !== 'notifications'} className={ENTER}>
        <NotificationSettingsManager initialSettings={notificationSettings} />
        </div>
      )}
        </div>
      </div>
    </>
  );
}
