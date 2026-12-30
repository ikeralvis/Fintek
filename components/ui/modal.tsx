'use client';

import * as React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type ModalProps = Omit<React.ComponentPropsWithoutRef<typeof DialogContent>, 'title'> & {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Botones: quedan fijos abajo mientras el cuerpo se desplaza. */
  footer?: React.ReactNode;
};

/** Hoja inferior en móvil y diálogo centrado desde `sm:`, con título y pie fijos. */
export function Modal({ open, onClose, title, description, footer, children, className, ...props }: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent
        className={cn('flex flex-col gap-0 overflow-hidden p-0', className)}
        {...(description ? {} : { 'aria-describedby': undefined })}
        {...props}
      >
        <div className="space-y-2 px-6 pb-4 pr-12 pt-6">
          <DialogTitle className="leading-snug">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">{children}</div>}
        {footer && <DialogFooter className="px-6 pt-2">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
