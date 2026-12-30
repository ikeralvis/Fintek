/** Países ISO 3166-1 alfa-2. Los nombres salen de Intl, así no hay que mantener una tabla. */
const CODES = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
  'UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

const names = new Intl.DisplayNames(['es'], { type: 'region' });

export const countryName = (code?: string | null): string =>
  code && /^[A-Z]{2}$/.test(code) ? names.of(code) ?? code : 'Sin país';

export type Country = { code: string; name: string };

let cached: Country[] | null = null;
export function countries(): Country[] {
  cached ??= CODES.map(code => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return cached;
}

/** Minúsculas y sin acentos, para buscar "peru" y encontrar "Perú". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function searchCountries(query: string): Country[] {
  const q = fold(query);
  if (!q) return countries();
  const starts: Country[] = [];
  const rest: Country[] = [];
  for (const c of countries()) {
    const name = fold(c.name);
    if (name.startsWith(q) || c.code.toLowerCase() === q) starts.push(c);
    else if (name.includes(q)) rest.push(c);
  }
  return [...starts, ...rest];
}
