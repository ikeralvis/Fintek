import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Lista o pantalla sin datos. `children` es la acción que la llena. */
export function EmptyState({ icon: Icon, title, description, children, className }: {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center rounded-2xl border border-dashed border-border px-5 py-12 text-center', className)}>
      {Icon && <Icon className="mb-3 h-10 w-10 text-muted-foreground" aria-hidden />}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
