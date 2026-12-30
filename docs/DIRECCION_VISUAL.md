# Fintek: dirección visual nueva (borrador)

Fecha: 30 de diciembre de 2026. **Sin aplicar.** Hasta que se decida, manda [DESIGN.md](../DESIGN.md).
Se están buscando más referencias.

## Referencias

| Referencia | Qué gusta | Vista |
|---|---|---|
| [Zentra, panel de pagos](https://dribbble.com/shots/26446179-Dashboard-for-payment-and-business-analytics) | Cristal, bordes, colores | Sí |
| [Panel de analítica con agente de IA](https://dribbble.com/shots/27326449-AI-Agent-Dashboard-for-payment-business-analytics) | Cristal, bordes, colores | Sí |
| [Revolut iOS en Mobbin](https://mobbin.com/apps/revolut-ios-28b2d970-a05d-4509-99dd-83d47dbc3a16/aa23fa4c-2ecb-4027-b126-335f9fcd86b1/ui-elements) | Estilo general | No: pide sesión |
| [Rocket Money web en Mobbin](https://mobbin.com/apps/rocket-money-web-0b210b21-3e66-4675-a014-35f09f8bdeae/df7a58d4-6f89-442b-b57e-f8c578d410e5/screens) | «Muy nuestro estilo» | No: pide sesión |

## Lo que comparten las dos vistas

- **Fondo y tarjetas:** fondo gris muy claro, tarjetas casi blancas con borde claro fino y sombra mínima.
- **Esquinas:** grandes en tarjetas (unos 20–24 px); píldoras en filtros, etiquetas y botones de icono.
- **Color:** base neutra y un azul protagonista; verde y rosa para estados. Degradados suaves solo en una o dos tarjetas destacadas.
- **Texturas:** rayado diagonal en barras y áreas; la elegida va en color sólido. Indicadores de puntos.
- **Cristal:** en lo que flota sobre los datos (globo del gráfico, caja de preguntar a la IA), no en todas las tarjetas.
- **Cifras:** muy grandes, con la etiqueta pequeña y gris.
- **Botones:** el principal, oscuro y con algo de relieve; los secundarios, blancos con borde.
- **IA:** caja de preguntar dentro de la tarjeta del gráfico y una franja con el resumen del día.

## Suscripciones

Referencia favorita: [SubsDay](https://subsday.appps.od.ua/) ([App Store](https://apps.apple.com/ua/app/subsday-subscription-calendar/id6743316600)).
También gustan [Rema](https://getrema.app/), [Subsigo](https://apps.apple.com/es/app/subsigo-subscription-manager/id6762444472) y [SubManager](https://submanager.app/).

Lo que comparten: un **calendario del mes como pieza central**, con el logo de cada pago en su día, y encima una sola cifra enorme.
SubsDay añade un anillo por categorías con previsión; Subsigo, «lo que queda este mes» (ingresos, menos suscripciones, menos otros gastos).

- Una tarjeta por pago, separadas: logo grande, nombre, fecha con «en 4 días» y precio a la derecha.
- Total del mes muy grande arriba.
- Mini calendario con los logos en el día de cada cobro.
- Añadir desde una rejilla de servicios conocidos.
- Fondo con un degradado difuminado del color de la marca; botón principal en píldora con sombra de su color.

## Por qué hoy se ve plana

Hipótesis, a comprobar con una pantalla de prueba: fondo y tarjeta casi del mismo blanco, borde muy tenue,
sin elevación, radios pequeños y poco contraste de tamaño entre cifras y etiquetas.

## Nombre y logo

Pendiente de analizar: hay productos parecidos y la dirección web es larga.

## Cómo llevarlo a Fintek

1. Tokens primero (`app/globals.css`): radio, borde, sombra, azul de acento y fondo, en claro y oscuro.
2. Después las piezas comunes: `Card`, `Button`, `Modal`, `Segmented`, `PageHeader`. Así cambian todas las pantallas a la vez.
3. Gráficos en `chart.tsx`: rayado, elemento elegido sólido y globo de cristal.
4. Probar en Inicio antes de extenderlo.

## Por decidir

- Azul de acento o seguir monocromo (hoy el color solo se usa cuando significa algo).
- Degradados: en qué tarjeta, si en alguna.
- El modo oscuro: las referencias vistas son claras.
