# Fintek en el móvil: propuestas

Fecha: 11 de diciembre de 2026. Sale de revisar el código, no de medir el uso real.
Tamaños: **S** (una tarde), **M** (unos días), **L** (una o dos semanas).

## Resumen

El mayor freno en el móvil es **meter datos**. La propuesta, en este orden:

1. ~~Arreglar los fallos de la entrada e importación~~ (hecho).
2. Importar desde capturas de pantalla (M).
3. Categorizar con IA lo que las reglas no resuelven (S, sobre el punto 2).
4. Asistente con tool calling (L). Solo si los puntos 2 y 3 se quedan cortos.

## 1. Pulir lo que ya hay

### Ya hecho (11 de diciembre de 2026)

Lo de importar y el atajo necesitan ejecutar antes `sql/import_and_payment_inbox.sql` en Supabase.

- Importes con punto o coma decimal, y aviso cuando una fecha o un importe no se entienden.
- Modales de importar y de crear cuenta en modo oscuro.
- La fecha por defecto de un movimiento es la local, no la de UTC.
- Duplicados al importar: se compara por importe, sentido y fechas cercanas, y los dudosos los
  decides tú.
- La importación es todo o nada y reintentarla no repite movimientos.
- Pagos de Apple Pay por atajo: quedan pendientes de confirmar (Configuración → Atajos).
- Paginación de las consultas grandes (carga del año, inversiones, estadísticas y predicción), que
  Supabase cortaba en 1000 filas.

### Comodidad

| Idea | Notas | Tamaño |
|---|---|---|
| "Cuadrar saldo": escribes lo que dice el banco y ves la diferencia | Muy útil en una app sin conexión bancaria. | S |
| Importar visible desde el botón + | Hoy está dentro de Movimientos y de cada cuenta. | S |
| Plantillas de gastos frecuentes (un toque) | A partir de tu historial. | S |
| Accesos directos al mantener pulsado el icono ("Añadir gasto") | `shortcuts` en `manifest.json`. Funciona en Android; no cuentes con ello en iPhone. | S |
| Apuntar sin cobertura y sincronizar después | Hoy el service worker no guarda movimientos pendientes. | M |
| Revisar categorías deslizando, una a una | Para vaciar los "sin categoría". | M |

## 2. Importar desde capturas (Kutxabank móvil)

Se puede. Un modelo con visión lee la captura y devuelve filas estructuradas, que entran en la
pantalla de revisión que ya existe.

**Flujo**

1. Eliges una o varias capturas de la galería.
2. El móvil las reduce de tamaño y las envía al servidor.
3. El modelo devuelve `fecha`, `concepto`, `importe` y `signo` en un formato fijo.
4. Se marcan los posibles duplicados.
5. Revisas y confirmas. Nada se guarda sin tu confirmación.

**Detalles que hay que cuidar**

- Las capturas se solapan: comparar por importe y fecha (±2 días), no por texto exacto.
- El móvil muestra conceptos cortados y fechas como "Hoy" o sin año: pasar al modelo la fecha actual.
- Si la captura muestra el saldo, compararlo con el de la cuenta para detectar filas que faltan.
- Next limita por defecto el cuerpo de una Server Action a 1 MB: usar una ruta de API o subir el límite.
- La clave de la API va solo en el servidor.

**Compartir directamente a Fintek:** en Android una PWA puede aparecer en el menú "Compartir"
(Web Share Target). En iPhone no, así que allí se elige la imagen desde la app.

**Alternativa sin IA:** OCR en el propio móvil (p. ej. Tesseract). No sale ningún dato, pero habría que
escribir y mantener las reglas para interpretar el diseño de cada banco.

## 3. IA

### Qué modelo

Para leer capturas y categorizar basta uno pequeño. Con Claude sería **Claude Haiku 5.5**
(`claude-haiku-5-5`): 0,10 $ por millón de tokens de entrada y 0,50 $ de salida (hasta 100.000 tokens
por petición).

Estimación sin medir: una captura ronda los 0,001 $. Un uso personal quedaría muy por debajo de 1 $ al mes.
Antes de decidir, probar con 20 o 30 capturas reales y contar aciertos. Si no llega, probar un modelo mayor.

### Categorizar, por capas

1. Reglas actuales (`importCategorization.ts`), gratis.
2. Lo aprendido de tus correcciones (guardar `comercio → categoría`).
3. IA solo para lo que quede, en un único lote, eligiendo entre **tus** categorías.

### Asistente con tool calling

Escribir "ayer 12 € en el bar con la cuenta de Kutxa" y que prepare el movimiento. O preguntar
"¿cuánto llevo en restaurantes este año?".

| Herramienta | Tipo |
|---|---|
| `buscar_movimientos`, `resumen_por_categoria`, `saldos` | Lectura |
| `proponer_movimiento`, `proponer_traspaso`, `proponer_categoria` | Propuesta: muestra una tarjeta y tú confirmas |

Reglas de diseño:

- El modelo **nunca escribe** en la base de datos; confirma el usuario y escribe el código actual.
- Las herramientas usan la sesión del usuario (RLS), nunca la clave `service_role`.
- Validar con Zod todo lo que devuelva el modelo.
- Los conceptos bancarios son texto de terceros: tratarlos como datos, no como instrucciones.
- Las sumas las hace el código, no el modelo.
- Límite de peticiones por usuario y tope de gasto.

### Antes de activarlo

La app promete no ceder datos del banco. Enviar capturas o movimientos a un proveedor de IA exige
activarlo a propósito, y añadir ese proveedor a la política de privacidad.

## 4. Análisis

Ya existen: ritmo de gasto, subidas y bajadas por categoría, rachas, resumen mensual, previsión por
categoría, presupuestos y patrimonio. Lo que añadiría:

| Idea | Para qué | Tamaño |
|---|---|---|
| Previsión de saldo a fin de mes por cuenta | Saber si alguna se queda corta con los cobros previstos. | M |
| Detectar suscripciones en el historial | Cobros repetidos que no has dado de alta. | M |
| Aviso de subida de precio | La misma suscripción cobra más que antes. | S |
| Vista por comercio | Cuánto y cada cuánto en cada sitio. | M |
| Patrimonio de varios años | Guardar una foto mensual de saldos. | M |
| Fecha estimada para cada objetivo | Según tu ritmo de ahorro. | S |

"Predicción IA" hoy es media ponderada y regresión, no un modelo de IA. Conviene llamarla "Predicción"
si se añade un asistente de verdad.

## 5. Integraciones

| Opción | Qué aporta | Pegas |
|---|---|---|
| **Atajo de iPhone con Apple Pay** (hecho) | Al pagar, envía comercio e importe a Fintek. | Solo pagos con Apple Pay. Hay quejas de disparos fallidos o vacíos. Necesita una API con token propio. |
| **Enable Banking** (PSD2) | Movimientos automáticos. Gratis en modo restringido para tus propias cuentas. | Solo para ti, sin garantías de servicio. Falta confirmar Kutxabank en su lista oficial. Rompe el "sin conectar tu banco". |
| GoCardless Bank Account Data | Era la opción gratuita habitual. | Según terceros, ya no admite altas nuevas en el plan gratuito. |
| Calendario (`.ics`) | Ver los cobros previstos en tu calendario. | Poca cosa, pero barata. |

## Orden propuesto

1. ~~Fallos del apartado 1~~ (hecho).
2. Cuadrar saldo e importar desde el botón +.
3. Importar capturas.
4. Categorización con IA.
5. Previsión de fin de mes y detección de suscripciones.
6. Decidir si merecen la pena el asistente y la conexión bancaria.

## Fuentes

- [Enable Banking: preguntas frecuentes](https://enablebanking.com/docs/faq/)
- [Enable Banking: cambios de octubre de 2026](https://enablebanking.com/blog/2026/16/11/changelog-october-2026-675wa)
- [Cobertura de bancos españoles (comentario de terceros)](https://github.com/seru-codes/make-my-life-easier/issues/5)
- [Alternativas a GoCardless (terceros)](https://dev.to/johnfrandsen/gocardless-bank-account-data-alternatives-what-to-use-when-signups-are-disabled-326d)
- [Límites de las PWA en iOS (terceros)](https://tappwa.com/blog/ios-pwa-limitations-2026)
- [Fallos del disparador de transacciones de Atajos](https://developer.apple.com/forums/thread/765516)
