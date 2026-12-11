/**
 * Lectura de importes y fechas de extractos bancarios (CSV/Excel). Si un valor no se entiende se
 * devuelve null: nunca se inventa un importe ni una fecha.
 */

/**
 * Importe con coma o punto decimal: "1.234,56", "1,234.56", "12,50", "12.50", "-3,20 €".
 * Un único punto seguido de tres cifras ("1.234") se lee como millares, como en un banco español.
 */
export function parseAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  let s = value.replace(/[\s €$£]|EUR/gi, '').replace(/−/g, '-');
  let negative = false;
  if (/^[+-]/.test(s)) {
    negative = s[0] === '-';
    s = s.slice(1);
  } else if (s.endsWith('-')) {
    negative = true;
    s = s.slice(0, -1);
  }
  if (!/^[\d.,]*\d[\d.,]*$/.test(s)) return null;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let decimal = '';
  if (lastDot >= 0 && lastComma >= 0) {
    decimal = lastDot > lastComma ? '.' : ',';
  } else if (lastComma >= 0) {
    decimal = s.indexOf(',') === lastComma ? ',' : '';
  } else if (lastDot >= 0 && s.indexOf('.') === lastDot && !/^[1-9]\d{0,2}\.\d{3}$/.test(s)) {
    decimal = '.';
  }

  const cut = decimal ? s.lastIndexOf(decimal) : s.length;
  const whole = s.slice(0, cut);
  // Los millares van de tres en tres, y el separador decimal solo puede aparecer una vez.
  if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
  if (decimal && whole.includes(decimal)) return null;
  const integer = whole.replace(/[.,]/g, '');
  const fraction = s.slice(cut + 1);
  if (/[.,]/.test(fraction)) return null;
  const n = Number(`${integer || '0'}.${fraction || '0'}`);
  return negative ? -n : n;
}

/** Fecha del extracto como yyyy-MM-dd: dd/MM/aaaa (o aa), aaaa-MM-dd o número de serie de Excel. */
export function parseDate(value: unknown): string | null {
  if (typeof value === 'number') {
    // 25569 = 1 de enero de 1970 en la numeración de Excel.
    const d = new Date(Math.floor(value - 25569) * 86_400_000);
    return Number.isNaN(d.getTime()) ? null : toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if (typeof value !== 'string') return null;

  const s = value.trim();
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dmy = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?:\s.*)?$/.exec(s);
  if (!dmy) return null;
  const year = Number(dmy[4]);
  return toIso(year < 100 ? 2000 + year : year, Number(dmy[3]), Number(dmy[1]));
}

function toIso(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  const exists = d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  return exists && year >= 1990 && year <= 2100 ? d.toISOString().slice(0, 10) : null;
}
