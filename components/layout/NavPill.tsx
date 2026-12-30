'use client';

import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

/** Fondo del elemento activo de una navegación: se desliza de uno a otro dentro del mismo `id`. */
export default function NavPill({ id, className }: { id: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layoutId={id}
      aria-hidden
      className={cn('absolute inset-0', className)}
      transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.4, bounce: 0.15 }}
    />
  );
}
