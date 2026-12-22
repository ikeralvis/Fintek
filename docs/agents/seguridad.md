# Patrones seguros

## Base de datos

- Toda tabla nueva: RLS activada y políticas por `user_id = (select auth.uid())`, con `with check` en INSERT y UPDATE.
- La RLS por `user_id` no valida claves foráneas: comprueba con `owns_account` / `owns_category` (`sql/2026-11_security_hardening.sql`).
- Varias escrituras que deben ir juntas: función SQL `security invoker`. Sus `raise exception` llegan al usuario, escríbelos para él.
- Más de 1000 filas: `fetchAll` (`lib/supabase/fetchAll.ts`), con orden estable.
- Migraciones en `sql/`, idempotentes y en una transacción.

## Server Actions

```ts
'use server';
const supabase = await createClient();            // lib/supabase/server
const { data: { user } } = await supabase.auth.getUser(); // nunca getSession()
if (!user) return { error: 'No autenticado' };
const input = Schema.safeParse(raw);              // Zod
// …
catch (err) { return { error: toActionError(err, 'nombre') }; } // nunca err.message
```

## API

- `createAdminClient` se salta RLS: autentica primero y filtra cada consulta por el dueño.
- Crons: exigen `Authorization: Bearer CRON_SECRET` y fallan cerrados si falta.
- Atajo (`app/api/shortcuts/payment`): token propio, solo se guarda su SHA-256, límite de tamaño y de pagos por día. Solo crea pendientes; nunca toca saldos.

## Navegador

- CSP con nonce en `proxy.ts`; un origen externo nuevo se añade ahí. Cabeceras fijas en `next.config.ts`.
- Nada de `dangerouslySetInnerHTML` con datos de usuario.
- El bloqueo biométrico (`AppLock`) es solo de interfaz: no lo trates como control de acceso.

## Entradas de terceros

- Destino de redirección: `safeNextPath` (`lib/safeRedirect.ts`).
- Suscripciones push: `isPushEndpoint` (`lib/push/endpoint.ts`) al guardar y al enviar.
- Cuerpo de una API sin sesión: `readLimitedText` (`lib/shortcutPayment.ts`), no `request.text()`.
- CSV exportado: los textos pasan por `esc` de `periodCsv`, que neutraliza fórmulas.

## Ajustes en el panel de Supabase

Activados: captcha (Turnstile), "secure password change", "secure email change" y bloqueo de contraseñas filtradas. Por eso:

- Toda llamada de Auth con contraseña o correo (`signInWithPassword`, `signUp`, OTP, recuperación) envía `captchaToken`.
- Los errores de Auth se muestran con `authErrorMessage` (`lib/authErrors.ts`), nunca en inglés.
