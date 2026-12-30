# Fintek: diseño visual

El aspecto: qué color, forma y movimiento usar. Qué componente usar está en [docs/agents/componentes.md](docs/agents/componentes.md) y la disposición por tamaño de pantalla en [docs/agents/responsive-pwa.md](docs/agents/responsive-pwa.md).

Hay un rediseño en estudio, sin aplicar: [docs/DIRECCION_VISUAL.md](docs/DIRECCION_VISUAL.md).

**Carácter**: sobrio y neutro (zinc), acento monocromo, como una app de iOS. El color solo se usa cuando significa algo. Es una herramienta de uso diario: primero leer cifras, sin adornos.

## Color

Los tokens viven en `app/globals.css` (claro y oscuro) y `tailwind.config.ts`. Usa `bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`. No uses `text-neutral-900` ni hex sueltos: fallan en oscuro.

| Significado | Clases |
|---|---|
| Gasto, exceso, borrar | `text-accent-600 dark:text-accent-400` (rosa); `destructive` en botones |
| Ingreso, va bien | `text-secondary-600 dark:text-secondary-400` (esmeralda) |
| Traspaso | `text-primary` |
| Viajes | `var(--trip)` |

`secondary-*` y `accent-*` son aquí esmeralda y rosa, no los de shadcn. Los colores de categorías, bancos y tarjetas son datos del usuario.

## Tipo

- Geist (`font-sans`). Por debajo de 640 px la raíz es de **18 px**, así que todo lo medido en `rem` crece en móvil.
- Título de pantalla: `text-2xl font-bold text-foreground`. Cabecera compacta: `text-lg font-semibold`.
- Importes siempre con `tabular-nums` y `formatCurrency`.

## Forma

| Pieza | Radio |
|---|---|
| Botones y campos | `rounded-xl` |
| Tarjetas y grupos de filas (`divide-y`) | `rounded-2xl` |
| Parte alta de una hoja inferior | `rounded-t-3xl` |
| Píldoras, avatares, barras flotantes | `rounded-full` |

Superficie: `border border-border bg-card`, con `shadow-soft` como mucho (`Card`). `shadow-strong` para lo que flota. Cristal (`liquid-glass`) solo en las barras de navegación flotantes.

## Movimiento

- Librería: `motion` (`motion/react`). Entradas y salidas de Radix: `tw-animate-css`.
- Pulsar: `transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none`.
- Aparecer o desplegar: 0,2–0,25 s con `ease: [0.16, 1, 0.3, 1]`.
- Elemento activo de una navegación: `NavPill`.
- Todo movimiento respeta «reducir movimiento» (`useReducedMotion` o `motion-reduce:`).

## Ojo

`app/globals.css` fuerza con `!important` el color primario en todo `button[type="submit"]`. Un envío con otro aspecto necesita `type="button"`.
