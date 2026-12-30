'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import NavPill from '@/components/layout/NavPill';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, NEW_TRANSACTION_HREF, isNavActive, type NavItem } from '@/lib/navigation';

const barItems = NAV_ITEMS.filter(i => i.mobile);
const menuItems = NAV_ITEMS.filter(i => !i.mobile);
const itemClass = 'relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-transform active:scale-95 motion-reduce:transition-none';

/** Barra flotante de cristal del móvil, con la hoja "Más". */
export default function BottomNav() {
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreActive = isMoreOpen || menuItems.some(i => isNavActive(pathname, i));

  const content = (Icon: NavItem['icon'], label: string, active: boolean) => (
    <>
      {active && <NavPill id="bottomnav-active" className="rounded-full bg-foreground/10" />}
      <Icon className="relative h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
      <span className="relative text-[10px] font-semibold leading-none">{label}</span>
    </>
  );

  const barLink = (item: NavItem) => {
    const active = !isMoreOpen && isNavActive(pathname, item);
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(itemClass, active ? 'text-foreground' : 'text-muted-foreground')}
      >
        {content(item.icon, item.name, active)}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Secciones"
        className="liquid-glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-0.5 rounded-full p-1.5 md:hidden"
      >
        {barItems.slice(0, 2).map(barLink)}
        <Link
          href={NEW_TRANSACTION_HREF}
          onClick={() => sessionStorage.setItem('previousPath', pathname + window.location.search)}
          aria-label="Nuevo movimiento"
          className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-strong transition-transform active:scale-90 motion-reduce:transition-none"
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} />
        </Link>
        {barItems.slice(2).map(barLink)}
        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          aria-expanded={isMoreOpen}
          className={cn(itemClass, moreActive ? 'text-foreground' : 'text-muted-foreground')}
        >
          {content(Menu, 'Más', moreActive)}
        </button>
      </nav>

      <Dialog open={isMoreOpen} onOpenChange={setIsMoreOpen}>
        <DialogContent className="pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <DialogTitle>Menú</DialogTitle>
          <DialogDescription className="sr-only">Resto de secciones de la app</DialogDescription>
          <div className="grid grid-cols-3 gap-x-3 gap-y-4">
            {menuItems.map(item => (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setIsMoreOpen(false)}
                className="flex flex-col items-center gap-2 text-center transition-transform active:scale-95 motion-reduce:transition-none"
              >
                <span className={cn(
                  'flex h-14 w-14 items-center justify-center rounded-2xl',
                  isNavActive(pathname, item) ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                )}>
                  <item.icon className="h-6 w-6" strokeWidth={1.5} />
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">{item.name}</span>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
