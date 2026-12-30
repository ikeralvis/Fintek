'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export type ConfirmOptions = {
  title: string;
  description?: string;
  /** Texto del botón que confirma: un verbo («Eliminar», «Revocar»). */
  confirmLabel?: string;
  /** Por defecto `true`: casi todo lo que se confirma borra algo. */
  destructive?: boolean;
};

type Request = ConfirmOptions & { resolve: (accepted: boolean) => void };

let show: ((request: Request) => void) | null = null;

/** Sustituye a `confirm()`: `if (!(await confirmAction({ title: '¿Eliminar?' }))) return;` */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return new Promise(resolve => {
    if (show) show({ ...options, resolve });
    else resolve(false);
  });
}

/** Se monta una sola vez, en el layout raíz. */
export function ConfirmDialog() {
  const [request, setRequest] = useState<Request | null>(null);
  // Aparte de la petición, para que el texto no desaparezca durante la animación de cierre.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    show = next => {
      setRequest(previous => {
        previous?.resolve(false);
        return next;
      });
      setOpen(true);
    };
    return () => { show = null; };
  }, []);

  const answer = (accepted: boolean) => {
    request?.resolve(accepted);
    setOpen(false);
  };

  return (
    <Modal
      open={open}
      onClose={() => answer(false)}
      title={request?.title}
      description={request?.description}
      role="alertdialog"
      className="sm:max-w-sm"
      footer={
        <>
          <Button type="button" variant="secondary" size="lg" onClick={() => answer(false)}>
            Cancelar
          </Button>
          <Button type="button" variant={request?.destructive === false ? 'default' : 'destructive'} size="lg" onClick={() => answer(true)}>
            {request?.confirmLabel ?? 'Eliminar'}
          </Button>
        </>
      }
    />
  );
}
