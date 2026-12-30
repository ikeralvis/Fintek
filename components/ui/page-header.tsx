import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const BACK = '-ml-2 rounded-xl p-2 text-foreground transition-colors hover:bg-muted';

/** Cabecera de pantalla: volver, título (con subtítulo opcional) y acciones a la derecha. */
export function PageHeader({ title, subtitle, back = '/dashboard', backLabel = 'Volver', action, width = 'max-w-5xl' }: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Ruta, o función si depende del historial. */
  back?: string | (() => void);
  backLabel?: string;
  action?: React.ReactNode;
  /** Ancho máximo, el mismo que el contenido de la pantalla. */
  width?: string;
}) {
  const arrow = <ArrowLeft className="h-5 w-5" />;
  return (
    <header className="sticky top-0 z-20 glass-nav border-b px-5 py-3 md:max-lg:static">
      <div className={cn('mx-auto flex min-h-10 items-center justify-between gap-3', width)}>
        {typeof back === 'string'
          ? <Link href={back} aria-label={backLabel} className={BACK}>{arrow}</Link>
          : <button type="button" onClick={back} aria-label={backLabel} className={BACK}>{arrow}</button>}
        <div className="min-w-0 text-center">
          <h1 className="truncate text-lg font-semibold leading-tight text-foreground">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted-foreground first-letter:uppercase">{subtitle}</p>}
        </div>
        <div className="flex min-w-9 shrink-0 items-center justify-end gap-1">{action}</div>
      </div>
    </header>
  );
}
