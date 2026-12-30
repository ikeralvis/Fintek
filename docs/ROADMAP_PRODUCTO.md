# Fintek: qué falta

Única lista de pendientes. Lo que ya hace la app está en [SPEC.md](../SPEC.md): al terminar algo, quítalo de aquí y descríbelo allí.

Tamaños: **S** (una tarde), **M** (unos días), **L** (una o dos semanas).

## Pulir

| Qué | Tamaño |
|---|---|
| Revisar cada pantalla en iPad (11" y 13", vertical y horizontal): lista y detalle lado a lado en Movimientos y Cuentas; el manifiesto pide vertical, comprobar si impide girar | M |
| Modales que faltan por unificar ([inventario](agents/modales.md)) | S |
| Aspecto nuevo ([dirección en estudio](../DESIGN.md#dirección-en-estudio-sin-aplicar)) y nombre ([MARCA.md](MARCA.md)) | M–L |
| Errores previos de `npm run lint`, que la CI ejecuta | S |

## Meter datos (el mayor freno en el móvil)

| Qué | Tamaño |
|---|---|
| Botón «Importar» en el + y en Inicio, con arrastrar y soltar en PC | S |
| Recordar el formato de cada banco: asignas las columnas una vez | S |
| «Cuadrar saldo»: escribes lo que dice el banco y ves la diferencia | S |
| Plantillas de gastos frecuentes, de un toque | S |
| Accesos directos al mantener pulsado el icono (`shortcuts` del manifiesto; en iPhone no) | S |
| Revisar la importación por grupos: listos, dudosos, sin categoría | M |
| Historial de importaciones con «deshacer» | M |
| Revisar los «sin categoría» deslizando, uno a uno | M |
| Apuntar sin cobertura y sincronizar después | M |
| Importar capturas y PDF con IA ([detalle](agents/ia.md#leer-capturas-y-extractos)) | M |
| Atajo de iPhone «Enviar a Fintek» desde el menú compartir | M |

## Reglas propias

| Qué | Tamaño |
|---|---|
| Guardar en Supabase los avisos de traspaso descartados (hoy, solo en el dispositivo) | S |
| Cambiar el concepto por regla y aprender de tus correcciones | M |
| Poder ocultar las sugerencias de fábrica y retirar las listas fijas (`lib/transactionSuggestions.ts`, `lib/utils/importCategorization.ts`) | M |

## Análisis

| Qué | Tamaño |
|---|---|
| Aviso cuando un pago fijo sube de precio | S |
| Fecha estimada para cada objetivo según tu ritmo | S |
| Presupuestos: cómo acabará el mes y cuánto gastar al día; sugerir presupuesto con tu media | M |
| Presupuesto por viaje | M |
| «Lo que queda este mes»: ingresos menos pagos fijos y gastos | S |
| Detectar en el historial cobros repetidos sin dar de alta | M |
| Añadir pagos fijos desde una rejilla de servicios también con la lista llena | S |
| Comparar dos meses o dos años, vista por comercio y resumen del año | M |
| De dónde viene el dinero y a dónde va (diagrama de flujo) | M |
| Previsión de saldo a fin de mes por cuenta | M |
| Patrimonio de varios años (foto mensual de saldos) | M |

## IA (L)

Asistente, resumen mensual y recomendaciones: [agents/ia.md](agents/ia.md).

## Antes de hacerlo público (L)

- Primer uso guiado: banco, cuenta, categorías e importar.
- Quitar lo hecho a tu medida: categorías como «Pelu» o «Redondeo» y formatos de un solo banco.
- Exportar todos los datos y borrar la cuenta desde la app.
- Términos, privacidad y aviso claro de qué se envía a la IA; límites de uso y coste por usuario.
- Registro de errores y copias de seguridad.
- Revisar RLS y la API con usuarios que no se fían entre sí.
- Decidir qué pasa con el repositorio, hoy público.

## Integraciones posibles

| Opción | Pegas |
|---|---|
| [Enable Banking](https://enablebanking.com/docs/faq/) (PSD2): movimientos automáticos, gratis para tus cuentas | Sin garantías; falta confirmar Kutxabank; rompe el «sin conectar tu banco» |
| Calendario `.ics` con los cobros previstos | Aporta poco, pero es barato |

GoCardless ya no parece admitir altas gratuitas (según terceros).
