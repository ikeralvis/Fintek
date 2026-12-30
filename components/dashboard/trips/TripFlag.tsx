import 'flag-icons/css/flag-icons.min.css';
import { MapPin } from 'lucide-react';
import { countryName } from '@/lib/countries';
import { cn } from '@/lib/utils';

const SIZES = { sm: 'h-4 w-[1.35rem] rounded-[3px]', md: 'h-9 w-12 rounded-lg', lg: 'h-12 w-16 rounded-xl' };

/** Bandera en SVG (Windows no pinta los emojis de bandera). Sin país, un pin. */
export default function TripFlag({ code, size = 'md', className }: {
  code?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const box = cn('relative shrink-0 overflow-hidden ring-1 ring-inset ring-border', SIZES[size], className);
  if (!code) {
    return (
      <span className={cn(box, 'flex items-center justify-center bg-muted')} aria-hidden="true">
        <MapPin className="h-1/2 w-1/2 text-muted-foreground" />
      </span>
    );
  }
  return (
    <span className={box} role="img" aria-label={countryName(code)}>
      <span className={`fi fi-${code.toLowerCase()} absolute inset-0 !h-full !w-full !bg-cover`} />
    </span>
  );
}
