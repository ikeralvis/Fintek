# IA: herramientas para que un agente use tus datos

Plan sin implementar (30 de diciembre de 2026). Léelo antes de construir el asistente, los resúmenes o las recomendaciones. Modelos y precios: comprobarlos en la documentación de Anthropic al empezar.

## Arquitectura

- **Una sola capa de herramientas** en `lib/ai/tools/`: funciones con esquema Zod de entrada y salida, que reutilizan la lógica de `lib/`. La usan el chat, los resúmenes programados y, más adelante, un servidor MCP.
- **El bucle corre en nuestro servidor** (ruta de API con la Messages API y el ejecutor de herramientas del SDK), porque las herramientas necesitan la sesión del usuario. La clave de la API solo está en el servidor.
- **Analítica sin modelo**: los paneles llaman a las mismas funciones directamente. El modelo solo redacta conclusiones sobre cifras ya calculadas.

## Seguridad (no negociable)

1. El usuario sale de la sesión, **nunca** de un argumento del modelo. Ninguna herramienta recibe `user_id`.
2. Cliente de Supabase con la sesión (RLS). Nunca `service_role`.
3. Las herramientas **no escriben**. Las de propuesta devuelven un borrador; la app lo muestra en el formulario normal y escribe tu confirmación.
4. Los conceptos, comercios y notas son texto de terceros: van como datos en el resultado, y nada de lo que digan cambia permisos ni dispara acciones.
5. Sin herramientas genéricas (SQL libre, URLs, ficheros).
6. Mínimo necesario: agregados antes que filas, y nunca correo, tokens ni identificadores de banco.
7. Activación explícita en Ajustes, aviso de qué se envía y a quién, y política de privacidad actualizada.
8. Límite de peticiones y de gasto por usuario, tope de vueltas por conversación y registro de llamadas (herramienta, hora, tamaño; no el contenido).

## Diseñadas para un agente

- Pocas y con nombres claros. Descripción: qué devuelve y **cuándo** usarla.
- `strict: true` con `additionalProperties: false`; `enum` para tipos y periodos; fechas `AAAA-MM-DD`; importes en euros.
- Las sumas y porcentajes los hace el código.
- Resultados cortos, con nombres (no solo ids), `total`, `truncated` y cursor. Máximo 50 filas.
- Errores que digan cómo corregir: «No existe la categoría "Bares"; las que hay son…».
- Lista y orden de herramientas fijos, para aprovechar la caché de instrucciones.
- El gasto sale siempre de `toAnalysisTransactions` (reglas en [SPEC.md](../../SPEC.md#dinero)).

## Herramientas

| Herramienta | Entrada | Devuelve | Para |
|---|---|---|---|
| `get_context` | — | Fecha de hoy, cuentas, categorías | Traducir «en Kutxa» o «este mes» |
| `get_balances` | fecha opcional | Saldo por cuenta, apartados, total | «¿Cuánto tengo?» |
| `search_transactions` | periodo, texto, categoría, cuenta, tipo, importe, cursor | Movimientos | Buscar |
| `summarize_spending` | periodo, agrupar por (categoría, comercio, mes, cuenta) | Totales | «¿En qué gasto?» |
| `compare_periods` | dos periodos, agrupación | Diferencias ordenadas | «¿Por qué he gastado más?» |
| `get_budget_status` | mes | Presupuesto, gastado, ritmo, previsión | Avisos y consejos |
| `get_recurring` | días a futuro | Cobros previstos, coste anual, subidas | Suscripciones |
| `forecast_balance` | cuenta, fecha | Saldo previsto y sus supuestos | «¿Llego a fin de mes?» |
| `get_goals` | — | Apartados con objetivo y ritmo necesario | Ahorro |
| `get_investments` | periodo | Valor, aportado, rentabilidad | Cartera |
| `get_trip_summary` | viaje | Gasto por día y categoría | Viajes |
| `find_anomalies` | periodo | Duplicados, cargos raros, posibles traspasos | Recomendaciones |
| `draft_transaction` | tipo, importe, fecha, cuenta, categoría, concepto | Borrador | «12 € en el bar» |
| `draft_rule` | texto a buscar, categoría | Borrador de regla | Categorizar |
| `draft_budget` | categoría, importe | Borrador | «Ponme un tope» |

## Usos

| Uso | Cómo |
|---|---|
| Chat | Panel accesible desde cualquier pantalla, con cifras y gráficas en la respuesta |
| Resumen mensual | Cron que calcula las cifras; el modelo solo escribe dos o tres conclusiones |
| Recomendaciones | El código detecta candidatos (`find_anomalies`, presupuestos); el modelo los explica |
| Categorizar importaciones | Un lote, solo lo que no resuelvan las reglas, eligiendo entre tus categorías |
| Chatbots externos (MCP) | Última fase: OAuth por usuario, solo lectura, revocable desde Ajustes |

## Ideas pedidas, fuera del chat

La IA como argumento de venta. El código calcula y detecta; el modelo explica y propone; nada se guarda sin que confirmes.

| Idea | Qué haría |
|---|---|
| Explicar los cambios | A la tarjeta «Qué ha cambiado» de Estadísticas, añadirle el porqué con los movimientos que lo explican |
| Detectar cosas | Cargos duplicados, suscripciones que suben, gastos fuera de lo habitual, pagos recurrentes sin registrar |
| Categorías nuevas | Proponer una cuando muchos gastos parecidos caen en «Otros» o mezclados |
| Crear movimientos | Escribir o dictar «12 € de cena ayer» y revisar el borrador |
| Revisar presupuestos | Cuáles se van a pasar, cuáles están mal dimensionados y qué importe proponer |

## Leer capturas y extractos

1. Eliges capturas de la app del banco; el móvil las reduce y las envía al servidor (ruta de API: una Server Action admite 1 MB por defecto).
2. El modelo devuelve `fecha`, `concepto`, `importe` y `signo` en formato fijo, sabiendo la fecha de hoy (las capturas dicen «Hoy» u omiten el año).
3. Entran en la revisión de importación; los duplicados se comparan por importe y fecha (±2 días), porque las capturas se solapan. Si se ve el saldo, se contrasta para detectar filas que faltan.
4. Nada se guarda sin confirmar.

Para esto y para categorizar basta un modelo pequeño (hoy, Claude Haiku 5.5). Antes de decidir, probar con 20–30 capturas reales y contar aciertos. Sin IA cabe OCR en el móvil, a cambio de mantener reglas por banco.

Al categorizar, por capas: reglas, lo aprendido de tus correcciones y, solo para el resto, un lote a la IA con **tus** categorías. En Android la PWA puede recibir imágenes desde «Compartir»; en iPhone no.

## Orden de construcción

1. `get_context`, `get_balances`, `search_transactions`, `summarize_spending`, con tests de que un usuario no ve datos de otro.
2. Chat de solo lectura con límites y registro.
3. Borradores con confirmación.
4. Resumen mensual y recomendaciones.
5. MCP.

Antes de elegir modelo, preparar 30 preguntas reales con su respuesta correcta y medir aciertos y coste por pregunta.
