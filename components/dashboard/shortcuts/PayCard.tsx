import { BankLogo, type PickerAccount } from '@/components/ui/account-picker-sheet';
import { cn } from '@/lib/utils';

/** El atajo dibujado como su tarjeta: sirve para reconocer cuál es cada token. */
export default function PayCard({ name, color, account, footnote, className }: {
  name: string;
  color: string;
  account?: PickerAccount | null;
  footnote: string;
  className?: string;
}) {
  return (
    <div
      className={cn('flex aspect-[1.586] w-full flex-col justify-between rounded-2xl p-4 text-left text-white ring-1 ring-inset ring-white/15 transition-colors duration-200', className)}
      style={{ backgroundColor: color }}
    >
      <div className="flex items-start justify-between gap-3">
        <BankLogo account={account} size="wide" />
        {/* Chip */}
        <span className="h-7 w-9 shrink-0 rounded-md bg-white/25 ring-1 ring-inset ring-white/30" aria-hidden />
      </div>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold tracking-tight">{name || 'Nombre de la tarjeta'}</p>
        <p className="truncate text-xs text-white/85">
          {account ? [account.banks?.name, account.name].filter(Boolean).join(' · ') : 'Sin cuenta elegida'}
        </p>
        <p className="mt-1 truncate text-[11px] text-white/70">{footnote}</p>
      </div>
    </div>
  );
}
