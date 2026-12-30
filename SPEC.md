# Fintek: qué hace y con qué reglas

Qué hace la app hoy. Cómo está montado: [docs/agents/arquitectura.md](docs/agents/arquitectura.md). Lo que falta: [docs/ROADMAP_PRODUCTO.md](docs/ROADMAP_PRODUCTO.md).

## Límites

- Sin conexión bancaria: los datos entran a mano, por CSV/Excel o por el atajo de Apple Pay.
- Una persona por cuenta de usuario, en español y en euros.
- No hay ningún modelo de lenguaje: «Predicción IA» es estadística (media ponderada y regresión).
- Nada se guarda por su cuenta salvo los pagos automáticos.

## Dinero

- **Movimiento**: `income`, `expense` o `transfer`, siempre con importe positivo. Un traspaso entre cuentas propias es `transfer`, no un gasto más un ingreso.
- **Cuenta**: corriente (`checking`), ahorro (`savings`), monedero (`wallet`) o inversión (`investment`).
- **Gasto compartido** (`shared_amount`): la cuenta baja por el importe completo; tu gasto es el importe menos la parte de otros.
- **Reembolso** (`reimburses_id`): entra en la cuenta pero no cuenta como ingreso, salvo lo que te devuelvan de más.
- **Compensación**: en la misma categoría y mes, los ingresos restan de los gastos (p. ej. un Bizum enviado y devuelto).
- **Comparar periodos** (Estadísticas): un mes o año sin acabar se compara con el anterior hasta el mismo día.
- **Presupuesto del mes**: ingreso previsto − ahorro previsto − margen = lo que se reparte por categorías. A una categoría le cuentan sus gastos y también sus traspasos; las categorías de ahorro van aparte.
- **Inversión**: el saldo es el último valor apuntado; el rendimiento descuenta lo aportado y es ponderado por tiempo (cabecera de `lib/investments.ts`).
- **Apartados**: sub-saldos virtuales dentro de una cuenta; no cambian su saldo y entre todos no pueden superarlo.
- **Viajes**: enlazan movimientos existentes sin modificarlos; su gasto sigue las reglas de arriba.
- **Patrimonio**: los saldos pasados no se guardan, se reconstruyen (cabecera de `lib/netWorth.ts`).

## Pantallas y funciones

- **Inicio**: disponible del mes, ritmo de gasto (acumulado frente al mismo día del mes anterior y categorías principales), avisos, presupuestos, objetivos, próximos 7 días y cuentas. Cada bloque se oculta o reordena, y se recuerda en el dispositivo.
- **Pagos fijos**: calendario del mes, filtro por tipo, reparto mensual y previsión de seis meses. Cada frecuencia se pasa a su equivalente mensual; los pausados no cuentan; los cobros anteriores al próximo solo salen desde el alta. Un gasto marcado como «no es suscripción» no suma en el total de suscripciones (`lib/paymentSchedule.ts`).
- **Estadísticas**: mes o año, qué categorías han cambiado, gasto hormiga, comercios y días de la semana; exporta PDF, CSV o imagen.
- **Viajes**: resumen, diario por días y calendario; el resumen se comparte como imagen, generada en el dispositivo.
- **Preferencias**: sugerencias de categoría sí o no, reglas «el concepto contiene X → categoría Y» y detección de traspasos mal registrados (margen de días, palabras y categorías excluidas). Se guardan en `user_preferences`.
- **Avisos**: campana en Inicio y notificaciones push opcionales.

## Automatismos

Crons diarios (`vercel.json`):

- **Pagos automáticos** (`subscriptions`, semanal a anual; gasto, ingreso o traspaso): avisa el día antes, crea el movimiento al vencer y recupera hasta 12 atrasados.
- `/api/cron`: avisos push de presupuesto e inversión. También procesa `recurring_transactions`, un mecanismo antiguo cuyas acciones (`lib/actions/recurring.ts`) no usa ninguna pantalla.

Atajo de Apple Pay: crea un pago **pendiente**; hasta que lo confirmas no existe como movimiento ni toca saldos.

Importación: es todo o nada, repetirla no duplica y los posibles duplicados los decides tú.

## Rutas

La lista de secciones está en `lib/navigation.ts`. Cada una es `app/dashboard/<ruta>/`. Además: `pendientes/`, landing, login y textos legales.
