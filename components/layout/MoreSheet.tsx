'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Modal } from '@/components/ui/modal';
import { isNavActive, type NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';

type Props = { open: boolean; onClose: () => void; items: NavItem[] };

/** El resto de secciones en cuadrícula. Es el «Más» del móvil y del iPad en vertical. */
export default function MoreSheet({ open, onClose, items }: Props) {
  const pathname = usePathname();

  return (
    <Modal open={open} onClose={onClose} title="Menú">
      <div className="grid grid-cols-3 gap-x-3 gap-y-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:grid-cols-4">
        {items.map(item => (
          <Link
            key={item.key}
            href={item.href}
            onClick={onClose}
            aria-current={isNavActive(pathname, item) ? 'page' : undefined}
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
    </Modal>
  );
}
