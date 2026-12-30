import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

// En móvil, botón redondo y título grande, como en Viajes; desde `md`, barra con el título centrado.
const BACK = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted md:-ml-2 md:h-9 md:w-9 md:rounded-xl md:border-0 md:bg-transparent';

/** Cabecera de pantalla: volver, título (con subtítulo opcional) y acciones a la derecha. */
export function PageHeader({ title, subtitle, back = '/dashboard', backLabel = 'Volver', action, width = 'max-w-5xl', hideBackOnDesktop, children }: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Ruta, función si depende del historial, o `null` en las pantallas principales. */
  back?: string | (() => void) | null;
  /** Buscador o filtros, bajo el título. */
  children?: React.ReactNode;
  backLabel?: string;
  action?: React.ReactNode;
  /** Ancho máximo, el mismo que el contenido de la pantalla. */
  width?: string;
  /** Cuando en escritorio ya hay una navegación al lado. */
  hideBackOnDesktop?: boolean;
}) {
  const arrow = <ArrowLeft className="h-5 w-5" />;
  const backClass = cn(BACK, hideBackOnDesktop && 'md:invisible');
  return (
    <header className="sticky top-0 z-20 glass-nav px-4 pb-2 pt-4 md:border-b md:px-5 md:py-3 md:max-lg:static">
      <div className={cn('mx-auto flex min-h-10 items-center justify-between gap-3', width)}>
        {back === null
          ? <span className="hidden md:block md:min-w-9" />
          : typeof back === 'string'
            ? <Link href={back} aria-label={backLabel} className={backClass}>{arrow}</Link>
            : <button type="button" onClick={back} aria-label={backLabel} className={backClass}>{arrow}</button>}
        <div className="min-w-0 flex-1 md:text-center">
          <h1 className="truncate text-2xl font-bold leading-tight tracking-tight text-foreground md:text-lg md:font-semibold md:tracking-normal">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted-foreground first-letter:uppercase">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1 md:min-w-9">{action}</div>
      </div>
      {children && <div className={cn('mx-auto mt-3', width)}>{children}</div>}
    </header>
  );
}
