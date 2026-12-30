# Arquitectura

## Carpetas

| Ruta | Contenido |
|---|---|
| `app/dashboard/**` | App con sesión. Cada `page.tsx` es fina y monta un componente de `components/dashboard/`; suele tener `loading.tsx` |
| `app/(auth)`, `app/(legal)`, `app/page.tsx` | Login/registro, textos legales, landing pública |
| `app/api/**` | Crons (`vercel.json`), cierre de sesión y el endpoint del atajo |
| `components/{ui,dashboard,layout,security}` | Piezas reutilizables, pantallas, navegación, bloqueo |
| `components/{analysis,auth,landing}`, `components/*.tsx` | Análisis, captcha, landing; tema, cookies y service worker |
| `lib/actions/**` | Server Actions |
| `lib/**` | Lógica pura (presupuestos, estadísticas, inversiones, importación…) |
| `proxy.ts` | Sesión, rutas protegidas y CSP (sustituye a `middleware.ts`) |
| `sql/**`, `schema.sql`, `secure_tables.sql` | Migraciones y esquema base |
| `tests/**` | Vitest (jsdom por defecto; `// @vitest-environment node` para API) |

## Flujo de datos

1. `app/dashboard/layout.tsx` comprueba la sesión en servidor y carga cuentas activas, categorías y los movimientos **del año en curso**.
2. Los entrega a `DashboardProvider` (`lib/DashboardContext.tsx`); en cliente se leen con `useDashboard()`.
3. Tras escribir: `refreshData()` en cliente o `revalidatePath` en la Server Action.

- Estadísticas y presupuestos usan `analysisTransactions` (gastos compartidos a tu parte, de los reembolsos solo lo cobrado de más, y con ingresos compensando gastos por categoría y mes). `transactions` es el dato en bruto. Cualquier cálculo nuevo de gasto pasa por `toAnalysisTransactions` y carga también los ingresos.
- Otros años: `lib/useYearTransactions.ts`.
- Escrituras: hay dos caminos, Server Actions (`lib/actions/`) y Supabase desde el cliente protegido por RLS.
- Ingresos y gastos se insertan, editan y borran directamente en `transactions` (por ejemplo, desde `TransactionForm`); el saldo lo ajusta el trigger `update_account_balance`. No actualices `current_balance` además por tu cuenta.
- Excepción: en cuentas de inversión, `InvestmentsView` fija `current_balance` a partir del último valor apuntado.
- Viajes (`trips` + `trip_transactions`): el vínculo vive aparte, el movimiento no se toca. El gasto de un viaje sale de `tripSpend` (`lib/trips.ts`), que usa `toAnalysisTransactions`.
- Las transferencias usan las RPC `create_transfer`, `update_transfer` y `delete_transfer`: el trigger las ignora.
- Si varias escrituras deben aplicarse todas o ninguna, ponlas en una función SQL (como `import_movements` o `confirm_pending_transaction`).

## Añadir una sección

Crea `app/dashboard/<nombre>/page.tsx` y `loading.tsx`, el componente en `components/dashboard/` y la entrada en `lib/navigation.ts` (alimenta a la vez el menú de escritorio y el de móvil).

## Variables de entorno

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `CSP_REPORT_ONLY`.
