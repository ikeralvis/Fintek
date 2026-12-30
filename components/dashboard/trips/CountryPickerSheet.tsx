'use client';

import { useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { countryName, searchCountries } from '@/lib/countries';
import { cn } from '@/lib/utils';
import TripFlag from './TripFlag';

export default function CountryPickerSheet({ value, onChange }: { value: string | null; onChange: (code: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const results = searchCountries(query);
  const pick = (code: string | null) => {
    onChange(code);
    setOpen(false);
    setQuery('');
  };

  return (
    <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) setQuery(''); }}>
      <DialogTrigger asChild>
        <button type="button" className="flex h-12 w-full items-center gap-3 rounded-xl border border-input bg-card px-3 text-left">
          <TripFlag code={value} size="sm" />
          <span className={cn('flex-1 truncate text-sm', value ? 'text-foreground' : 'text-muted-foreground')}>
            {value ? countryName(value) : 'Elegir país'}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[min(80dvh,calc(var(--vvh,100dvh)-1rem))] flex-col gap-3 overflow-hidden p-4"
        // En táctil, enfocar solo abriría el teclado encima de la lista.
        onOpenAutoFocus={e => { if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) e.preventDefault(); }}
      >
        <DialogTitle className="px-1 text-base">País</DialogTitle>
        <label className="flex shrink-0 items-center gap-2 rounded-xl bg-muted px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (results[0]) pick(results[0].code); } }}
            placeholder="Buscar país"
            aria-label="Buscar país"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
          />
        </label>
        <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {results.map(c => (
            <li key={c.code} className="[content-visibility:auto] [contain-intrinsic-size:auto_44px]">
              <button type="button" onClick={() => pick(c.code)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-foreground hover:bg-muted">
                <TripFlag code={c.code} size="sm" />
                <span className="flex-1 truncate">{c.name}</span>
                {c.code === value && <Check className="h-4 w-4" />}
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Ningún país coincide</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
