<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fintek

Gestor de finanzas personales, en español, usado como PWA en el móvil y en el navegador del ordenador. No se conecta a bancos: los datos entran a mano, por importación de extractos o por atajos de Apple Pay.

Stack: Next.js (App Router), React, TypeScript, Tailwind, Radix, Supabase (Postgres + Auth + RLS), Vitest, Vercel.

## Lee antes de tocar (solo lo que aplique)

| Si vas a… | Lee |
|---|---|
| orientarte, crear pantallas o mover datos | [docs/agents/arquitectura.md](docs/agents/arquitectura.md) |
| hacer interfaz | [DESIGN.md](DESIGN.md), [docs/agents/componentes.md](docs/agents/componentes.md) y [docs/agents/responsive-pwa.md](docs/agents/responsive-pwa.md) |
| crear o cambiar un modal | [docs/agents/modales.md](docs/agents/modales.md) |
| cambiar cómo se calcula o se mueve el dinero | [SPEC.md](SPEC.md) |
| tocar datos, API, SQL o autenticación | [docs/agents/seguridad.md](docs/agents/seguridad.md) |
| hacer algo con un modelo de IA | [docs/agents/ia.md](docs/agents/ia.md) |
| elegir qué hacer a continuación | [docs/ROADMAP_PRODUCTO.md](docs/ROADMAP_PRODUCTO.md) |

## Reglas que no se rompen

1. Toda consulta y escritura respeta RLS; `service_role` solo en servidor y filtrando por dueño.
2. Antes de crear un componente, busca uno en el catálogo.
3. Todo cambio de interfaz funciona en móvil y escritorio, en claro y oscuro.
4. Las migraciones de `sql/` las ejecuta el usuario a mano en Supabase: avisa siempre que haya una nueva.
5. Antes de dar algo por hecho: `npm run typecheck`, `npx eslint <ficheros tocados>`, `npx vitest run`. `npm run lint` completo arrastra errores previos.
6. Commits convencionales (`feat:`, `fix:`, `chore:`), sin `Co-Authored-By`. Commit y push solo si se piden: `master` se despliega en Vercel.
7. El repositorio es público: ni datos personales ni claves en el código o los documentos.

Si cambias un patrón o un componente compartido, actualiza su documento en el mismo cambio.

## Ahorrar contexto

- Una tarea por sesión, diciendo pantalla y resultado esperado; si el encargo llega a medias, `/pedido`.
- Skills solo si la tarea las pide: interfaz nueva o rediseño, `design-taste-frontend`; animación y gestos, `emil-design-eng` o `apple-design`; móvil y PWA, `mobile-native`; API web dudosa, `modern-web-guidance`. Para arreglos y datos, ninguna.
- Para localizar código: `graphify def NOMBRE`, `graphify callers NOMBRE` o `graphify query "pregunta"`. Tras cambios grandes, `graphify update .`. Si no hay grafo o no encuentra algo, usa la búsqueda normal.
