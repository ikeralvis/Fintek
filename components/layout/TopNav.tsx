'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import MoreSheet from '@/components/layout/MoreSheet';
import NavPill from '@/components/layout/NavPill';
import { NAV_ITEMS, NEW_TRANSACTION_HREF, isNavActive } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const barItems = NAV_ITEMS.filter(i => i.tablet);
const moreItems = NAV_ITEMS.filter(i => !i.tablet);

/** Barra flotante de cristal arriba: iPad en vertical y ventanas estrechas. */
export default function TopNav() {
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreActive = moreItems.some(i => isNavActive(pathname, i));

  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 hidden justify-center gap-2 px-3 md:flex lg:hidden"
    >
      <div className="liquid-glass flex items-center gap-0.5 rounded-full p-1.5">
        {barItems.map(item => {
          const active = isNavActive(pathname, item);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn('relative flex h-9 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition-colors', active ? 'text-primary-foreground' : 'text-foreground')}
            >
              {active && <NavPill id="topnav-active" className="rounded-full bg-primary" />}
              <span className="relative">{item.name}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          aria-expanded={isMoreOpen}
          className={cn('flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-transform active:scale-95 motion-reduce:transition-none', moreActive ? 'bg-primary text-primary-foreground' : 'text-foreground')}
        >
          <Menu className="h-4 w-4" />
          Más
        </button>
      </div>
      <Link
        href={NEW_TRANSACTION_HREF}
        onClick={() => sessionStorage.setItem('previousPath', pathname + window.location.search)}
        aria-label="Nuevo movimiento"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-strong transition-transform active:scale-95 motion-reduce:transition-none"
      >
        <Plus className="h-5 w-5" />
      </Link>
      <MoreSheet open={isMoreOpen} onClose={() => setIsMoreOpen(false)} items={moreItems} />
    </nav>
  );
}
