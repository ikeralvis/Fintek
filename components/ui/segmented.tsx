'use client';

import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

/** Selector de 2 a 5 opciones excluyentes, con la activa resaltada. */
export function Segmented<T extends string>({ options, value, onChange, label, className }: {
  options: { value: T; label: React.ReactNode }[];
  value: T | undefined;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <div role="group" aria-label={label} className={cn('flex rounded-xl bg-muted p-1', className)}>
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn('relative min-h-9 flex-1 rounded-lg px-3 text-sm font-medium transition-colors', active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-lg border border-border bg-card"
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.35, bounce: 0.1 }}
              />
            )}
            <span className="relative flex items-center justify-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
