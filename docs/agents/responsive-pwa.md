# Móvil, escritorio y PWA

## Disposición

- Primero móvil. `sm:` pasa hojas a diálogos; `md:` es el salto a escritorio (navegación y rejillas); `lg:`/`xl:` son raros.
- Navegación, toda desde `lib/navigation.ts`: `BottomNav` flotante en móvil (`md:hidden`), `TopNav` flotante de `md` a `lg` (iPad en vertical) y `SideNav` lateral desde `lg`, plegable (ancho en `--sidenav`).
- «Más» abre `MoreSheet` (cuadrícula) igual en móvil que en iPad vertical.
- Barras flotantes: clase `liquid-glass`. Entre `md` y `lg` las cabeceras de página no son fijas (`md:max-lg:static`).
- El layout ya reserva hueco para la barra inferior (`pb-24 md:pb-0`). Lo que fijes abajo debe contar con ella y con `env(safe-area-inset-bottom)`.
- Alturas con `dvh`, no `vh`.

## Táctil y ratón

- Todo gesto (deslizar, tirar para refrescar) necesita alternativa con ratón y teclado.
- Autofoco solo con puntero fino (`(hover: hover) and (pointer: fine)`): en móvil abriría el teclado.
- Botones de icono con `aria-label` y zona de toque amplia.

## Teclado del móvil

- `app/globals.css` fuerza `font-size: 16px` en campos por debajo de 768 px (evita el zoom de iOS). Para uno mayor: `style={{ fontSize }}`.
- iOS ignora `interactive-widget`: toda pantalla o hoja `fixed` con campos usa `useKeyboardInset`, que mientras se escribe publica `--kb`, `--vvh` y `--vvt`. Ya lo usan `Dialog`, `TransactionForm`, `CategoryPickerSheet` e `ImportTransactionsModal`.

## PWA

- `public/manifest.json` (`standalone`, vertical) y `public/sw.js`, registrado por `ServiceWorkerRegistration`.
- El service worker guarda estáticos (cache-first) y páginas como respaldo sin conexión (network-first). **Nunca** `/api/`, `/auth/` ni datos de Supabase: mantenlo así.
- Si cambias la estrategia, sube `CACHE_NAME`. En desarrollo puede servir código antiguo: borra el service worker y las cachés.
- También gestiona las notificaciones push (`lib/push/`).
- La app puede volver de segundo plano horas después: recarga con `visibilitychange` lo que pueda haber cambiado.

## Comprobar

Móvil (390 px) y escritorio (1280 px), tema claro y oscuro.
