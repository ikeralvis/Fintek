'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronDown } from 'lucide-react';
import { PickerSheet } from '@/components/ui/picker-sheet';
import { cn } from '@/lib/utils';

export interface SelectSheetOption {
  value: string;
  label: string;
  description?: string;
  /** Icono representativo mostrado a la izquierda de la opción (opcional). */
  icon?: React.ReactNode;
}

export interface SelectSheetProps {
  options: SelectSheetOption[];
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  title?: string;
  /** Icono representativo mostrado a la izquierda del trigger (opcional). */
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  /** Oculta el trigger por defecto para abrir el sheet desde un control externo. */
  hideTrigger?: boolean;
  /** Estado de apertura controlado externamente (junto a `onOpenChange`). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Sustituto universal de <select> / dropdowns inline: en cualquier tamaño de pantalla abre
 * un Bottom Sheet nativo (desliza desde abajo en móvil, diálogo centrado en desktop),
 * reutilizando la misma mecánica responsive que <Dialog>.
 */
export function SelectSheet({
  options,
  value,
  onValueChange,
  placeholder = 'Selecciona una opción',
  title,
  icon,
  disabled,
  className,
  triggerClassName,
  hideTrigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: SelectSheetProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = setControlledOpen ?? setUncontrolledOpen;
  const selected = options.find((o) => o.value === value);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogPrimitive.Trigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              'flex h-10 w-full items-center gap-2 rounded-xl border border-input bg-card px-3.5 py-2 text-sm text-foreground shadow-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50',
              triggerClassName
            )}
          >
            {icon && <span className="shrink-0 text-muted-foreground">{icon}</span>}
            <span className={cn('flex-1 truncate text-left', !selected && 'text-muted-foreground')}>
              {selected ? selected.label : placeholder}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </DialogPrimitive.Trigger>
      )}

      <PickerSheet title={title} className={className}>
          <div className="flex-1 overflow-y-auto">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted',
                    isSelected ? 'font-semibold text-foreground' : 'text-foreground/90'
                  )}
                >
                  {option.icon && <span className="shrink-0 text-muted-foreground">{option.icon}</span>}
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{option.label}</span>
                    {option.description && (
                      <span className="block truncate text-xs text-muted-foreground">{option.description}</span>
                    )}
                  </span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
      </PickerSheet>
    </DialogPrimitive.Root>
  );
}
