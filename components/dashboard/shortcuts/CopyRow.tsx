'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

export default function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => { setCopied(true); toast.success('Copiado'); setTimeout(() => setCopied(false), 2000); },
      () => toast.error('No se pudo copiar'),
    );

  return (
    <div>
      <p className="text-[11px] font-semibold text-muted-foreground mb-1">{label}</p>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${label}`}
        className="w-full flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left hover:bg-muted transition-colors"
      >
        <code className="flex-1 min-w-0 break-all text-xs text-foreground">{value}</code>
        {copied ? <Check className="w-4 h-4 shrink-0 text-primary" /> : <Copy className="w-4 h-4 shrink-0 text-muted-foreground" />}
      </button>
    </div>
  );
}
