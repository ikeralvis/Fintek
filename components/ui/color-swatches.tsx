import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Muestrario para elegir un color de una lista cerrada. */
export function ColorSwatches({ colors, value, onChange }: {
  colors: { value: string; label: string }[];
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div role="group" aria-label="Color" className="flex flex-wrap gap-2.5">
      {colors.map(c => (
        <button
          key={c.value}
          type="button"
          aria-label={c.label}
          aria-pressed={value === c.value}
          title={c.label}
          onClick={() => onChange(c.value)}
          className={cn('flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 motion-reduce:transform-none', value === c.value && 'ring-2 ring-primary ring-offset-2 ring-offset-card')}
          style={{ backgroundColor: c.value }}
        >
          {value === c.value && <Check className="h-4 w-4 text-white" />}
        </button>
      ))}
    </div>
  );
}
