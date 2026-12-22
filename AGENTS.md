<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fintek

Gestor de finanzas personales, en español, usado como PWA en el móvil y en el navegador del ordenador. No se conecta a bancos: los datos entran a mano, por importación de extractos o por atajos de Apple Pay.

Stack: Next.js (App Router), React, TypeScript, Tailwind, Radix, Supabase (Postgres + Auth + RLS), Vitest, Vercel.

## Lee antes de tocar

| Si vas a… | Lee |
|---|---|
| orientarte, crear pantallas o mover datos | [docs/agents/arquitectura.md](docs/agents/arquitectura.md) |
| hacer interfaz | [docs/agents/componentes.md](docs/agents/componentes.md) y [docs/agents/responsive-pwa.md](docs/agents/responsive-pwa.md) |
| tocar datos, API, SQL o autenticación | [docs/agents/seguridad.md](docs/agents/seguridad.md) |

## Reglas que no se rompen

1. Toda consulta y escritura respeta RLS; `service_role` solo en servidor y filtrando por dueño.
2. Antes de crear un componente, busca uno en el catálogo.
3. Todo cambio de interfaz funciona en móvil y escritorio, en claro y oscuro.
4. Las migraciones de `sql/` las ejecuta el usuario a mano en Supabase: avisa siempre que haya una nueva.
5. Antes de dar algo por hecho: `npm run typecheck`, `npm run lint`, `npx vitest run`.
6. Commits convencionales (`feat:`, `fix:`, `chore:`).

Si cambias un patrón o un componente compartido, actualiza su documento en el mismo cambio.

## Ahorrar contexto

- Para localizar código: `graphify def NOMBRE`, `graphify callers NOMBRE` o `graphify query "pregunta"`. Tras cambios grandes, `graphify update .`. Si no hay grafo o no encuentra algo, usa la búsqueda normal.
