/** Ruta interna a la que volver tras iniciar sesión; cualquier destino externo acaba en el panel. */
export function safeNextPath(next: string | null): string {
  const base = 'https://app.invalid';
  if (!next || !next.startsWith('/') || !URL.canParse(next, base)) return '/dashboard';
  const url = new URL(next, base);
  return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : '/dashboard';
}
