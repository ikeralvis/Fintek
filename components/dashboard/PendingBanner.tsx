'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

/** Aviso de pagos sin confirmar. No pinta nada si no hay ninguno. */
export default function PendingBanner({ className = '' }: { className?: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      createClient()
        .from('pending_transactions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .then(({ count }) => setCount(count ?? 0));
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => document.removeEventListener('visibilitychange', load);
  }, []);

  if (!count) return null;

  return (
    <Link
      href="/dashboard/pendientes"
      className={`flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 ${className}`}
    >
      <Clock className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <span className="flex-1 text-sm font-semibold text-foreground">
        {count === 1 ? '1 pago por confirmar' : `${count} pagos por confirmar`}
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground" />
    </Link>
  );
}
