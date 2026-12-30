'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import NavPill from '@/components/layout/NavPill';
import { NAV_GROUPS, NAV_ITEMS, NEW_TRANSACTION_HREF, isNavActive, type NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';

type Props = {
  readonly userName?: string;
  readonly userEmail?: string;
};

const KEY = 'fintek_sidenav_collapsed';
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const read = () => { try { return window.localStorage.getItem(KEY) === '1'; } catch { return false; } };
const toggle = () => {
  try { window.localStorage.setItem(KEY, read() ? '0' : '1'); } catch { /* sin almacenamiento */ }
  listeners.forEach(l => l());
};

/** Menú lateral de escritorio e iPad en horizontal. Plegable a solo iconos. */
export default function SideNav({ userName, userEmail }: Props) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribe, read, () => false);

  // El layout reserva el hueco con esta variable.
  useEffect(() => {
    document.documentElement.style.setProperty('--sidenav', collapsed ? '4.5rem' : '15rem');
  }, [collapsed]);

  const link = (item: NavItem) => {
    const active = isNavActive(pathname, item);
    const Icon = item.icon;
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.name : undefined}
        className={cn(
          'relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors',
          collapsed && 'justify-center px-0',
          active ? 'text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
        )}
      >
        {active && <NavPill id="sidenav-active" className="rounded-lg bg-muted" />}
        <Icon className="relative h-4 w-4 shrink-0" />
        <span className={cn('relative truncate', collapsed && 'sr-only')}>{item.name}</span>
      </Link>
    );
  };

  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 hidden flex-col border-r border-border bg-card lg:flex',
        collapsed ? 'w-[4.5rem]' : 'w-60'
      )}
    >
      <div className={cn('flex h-16 shrink-0 items-center gap-2 px-4', collapsed && 'justify-center px-0')}>
        {!collapsed && (
          <Link href="/dashboard" className="flex min-w-0 flex-1 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-7 w-7 rounded-lg object-cover" />
            <span className="text-base font-bold tracking-tight text-foreground">Fintek</span>
          </Link>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Desplegar el menú' : 'Plegar el menú'}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Toggle className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 pb-2">
        <Link
          href={NEW_TRANSACTION_HREF}
          onClick={() => sessionStorage.setItem('previousPath', pathname + window.location.search)}
          title="Nueva transacción"
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-[13px] font-semibold text-primary-foreground transition-transform active:scale-[0.97] motion-reduce:transition-none"
        >
          <Plus className="h-4 w-4" />
          <span className={cn(collapsed && 'sr-only')}>Nuevo movimiento</span>
        </Link>
      </div>

      <nav aria-label="Secciones" className="flex-1 overflow-y-auto px-3 py-2">
        {NAV_GROUPS.map(group => (
          <div key={group.id} className="mb-4">
            <p className={cn('mb-1 px-3 text-[11px] font-medium text-muted-foreground', collapsed && 'sr-only')}>{group.label}</p>
            <div className="space-y-0.5">{NAV_ITEMS.filter(i => i.group === group.id).map(link)}</div>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-border p-3">
        {NAV_ITEMS.filter(i => i.group === 'system').map(link)}
        <div className={cn('flex items-center gap-2', collapsed && 'flex-col')}>
          {!collapsed && (
            <div className="min-w-0 flex-1 px-1">
              <p className="truncate text-xs font-medium text-foreground">{userName || 'Usuario'}</p>
              <p className="truncate text-[10px] text-muted-foreground">{userEmail}</p>
            </div>
          )}
          <ThemeToggle />
          <form action="/api/auth/signout" method="post">
            {/* Sin `type`: globals.css pinta de primario todo button[type="submit"]. */}
            <button
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent-500/10 hover:text-accent-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
