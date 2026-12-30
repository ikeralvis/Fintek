# Fintek: hacia un producto completo

Fecha: 30 de diciembre de 2026. Sale de revisar el código. No se ha probado en un iPad ni medido el uso real.
Complementa a [ROADMAP_MOVIL.md](ROADMAP_MOVIL.md). Tamaños: **S** (una tarde), **M** (unos días), **L** (una o dos semanas).

## Orden y estado

Única lista de pendientes. Al terminar algo, actualízala aquí.

| Fase | Qué | Estado | Tamaño |
|---|---|---|---|
| 0 | Probar la navegación en móvil, iPad y PC | Probado; el menú «Más» del iPad, rehecho sin subir | S |
| 1 | Navegación: barra lateral, barras flotantes y ajustes en columna | Hecho y subido | M |
| 2 | Componentes estándar (modales, confirmaciones, cabeceras) | Hecho sin subir, salvo `TransactionDialog`, importar extractos y base de selectores ([modales](agents/modales.md)) | M |
| 3 | Preferencias y reglas propias (incluye los avisos de traspasos) | Primera versión sin subir; SQL ya ejecutado | M |
| 4 | Importación sencilla | Pendiente | M–L |
| 5 | Pagos automáticos, estadísticas y presupuestos | Pendiente | M |
| 6 | Asistente con IA | Pendiente | L |
| 7 | Preparar para publicar | Pendiente | L |

Suelto: `npm run lint` tiene errores previos y la CI de GitHub lo ejecuta.

## Decisiones (30 de diciembre de 2026)

- PC e iPad en horizontal: **menú lateral** plegable. Hecho.
- iPad en vertical: barra flotante de cristal arriba. Móvil: barra flotante redondeada abajo. Hecho.
- Cristal hecho con CSS y animaciones con `motion`, sin añadir shadcn ni HeroUI: ya hay Radix y Tailwind.
- Ajustes en lista, con la sección en la URL. Hecho.
- Modales: un formulario por entidad. Inventario en [agents/modales.md](agents/modales.md).

## 1. Navegación, ajustes e iPad

La disposición ya hecha está en [agents/responsive-pwa.md](agents/responsive-pwa.md). Queda:

- Revisar cada pantalla en iPad (820×1180 y 1180×820 en 11"; 1024×1366 y 1366×1024 en 13"). Casi todo salta
  en `md:`, así que recibe el diseño de PC estrechado: rejillas, lista y detalle lado a lado en Movimientos y
  Cuentas, diálogos en vez de hojas, ratón además de tacto.
- El manifiesto pide orientación vertical: comprobar en el iPad si impide girar.

## 2. Estandarizar

- Modales y confirmaciones: piezas y orden en [agents/modales.md](agents/modales.md).
- `PageHeader`, `EmptyState`, `Segmented` y `StatCard` comunes.
- Repaso de estilo sobre esa base: [dirección visual nueva](DIRECCION_VISUAL.md), aún en estudio.

## 3. Ajustable a cada persona

**Por qué salen tantos «posibles traspasos mal registrados»** (`lib/internalMoves.ts`):

- Si *una* transferencia usa una categoría (p. ej. Redondeo), se marcan **todos** los gastos de esa categoría.
- Basta con que el concepto contenga «ahorro», «fondo», «inversi», «aportaci», «transferenc»…
- Lo que descartas se guarda solo en ese dispositivo.

Propuesta:

- Cada aviso dice por qué aparece («porque su categoría es Redondeo»).
- Acciones: descartar este, **no avisar nunca de esta categoría**, no avisar de este concepto.
- Ajustes → Reglas: activar o desactivar la detección, categorías y palabras excluidas, días de margen.
- Guardarlo en Supabase (`user_settings`) para que valga en todos los dispositivos.

**Hecho (30/12/2026):** Ajustes → Preferencias, guardado en `user_preferences`: sugerencias sí o no, reglas
«concepto contiene X → categoría Y», y en traspasos activar, margen, palabras y categorías excluidas. El aviso dice
su motivo. **Falta:** llevar a Supabase lo descartado, cambiar el concepto por regla, aprender de las correcciones y
las recomendaciones.

Lo mismo para las sugerencias, hoy fijas en `lib/transactionSuggestions.ts` e
`lib/utils/importCategorization.ts`: **tus reglas** («si el concepto contiene X → categoría Y, concepto Z»),
aprender de tus correcciones y poder ocultar las que vienen de fábrica.

**Limpieza pendiente** cuando todo sea configurable: listas fijas de `lib/transactionSuggestions.ts` e
`importCategorization.ts`, descartes en `localStorage` y componentes sin uso ([catálogo](agents/componentes.md)).

**Estadísticas** se ve pobre: falta comparar con otros periodos y decir qué ha cambiado y por qué (ver las ideas de IA en
[agents/ia.md](agents/ia.md)).

## 4. Importación sencilla

Hoy: CSV o Excel, con dos formatos reconocidos.

| Idea | Tamaño |
|---|---|
| Botón «Importar» en el + y en Inicio, con arrastrar y soltar en PC | S |
| Recordar el formato de cada banco: asignas las columnas una vez | S |
| Pantalla de revisión por grupos: listos, dudosos, sin categoría | M |
| Historial de importaciones con «deshacer esta importación» | M |
| Importar capturas y PDF con IA ([detalle](ROADMAP_MOVIL.md#2-importar-desde-capturas-kutxabank-móvil)) | M |
| Atajo de iPhone «Enviar a Fintek» desde el menú compartir (iOS no deja que una PWA aparezca ahí) | M |
| «Cuadrar saldo»: escribes lo que dice el banco y ves la diferencia | S |

Otras ideas de comodidad en el móvil: [ROADMAP_MOVIL.md](ROADMAP_MOVIL.md#comodidad).

## 5. Pagos automáticos, estadísticas y presupuestos

**Pagos automáticos**

- Portada con el total del mes en grande y cuánto queda por cobrar.
- Línea de tiempo del mes con los logos en su día; al tocar un día, sus cobros.
- Tarjetas con el color de cada servicio, coste anual y aviso de subida de precio.
- Detectar suscripciones en tu historial y ofrecer darlas de alta.
- Movimiento contenido: entrada escalonada y transición entre lista y calendario, respetando
  «reducir movimiento».

**Estadísticas**

- Comparar dos meses o dos años.
- De dónde viene el dinero y a dónde va (diagrama de flujo).
- Vista por comercio.
- Resumen del año.

**Presupuestos**

- Previsión de cómo acabará el mes y cuánto puedes gastar al día.
- Sugerencia de presupuesto a partir de tu media, con un toque.
- Presupuesto por viaje.

## 6. IA

Un asistente como panel que se abre desde cualquier pantalla, con respuestas que incluyan cifras y gráficas, y un
resumen mensual con dos o tres conclusiones. Modelo, herramientas y reglas de seguridad:
[agents/ia.md](agents/ia.md).

## 7. Para hacerlo público o venderlo

- Primer uso guiado: crear banco y cuenta, elegir categorías, importar.
- Quitar lo que está hecho a tu medida: categorías como «Pelu» o «Redondeo» y formatos de un solo banco.
- Exportar todos los datos y borrar la cuenta desde la app.
- Términos, privacidad y aviso claro de qué se envía a la IA.
- Límites de uso y coste por usuario en la IA.
- Registro de errores y copias de seguridad.
- Revisar RLS y la API con usuarios que no se fían entre sí.
- Decidir qué pasa con el repositorio, que hoy es público, si se va a vender.
