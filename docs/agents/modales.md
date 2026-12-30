# Modales: inventario y plan para unificarlos

Fecha: 30 de diciembre de 2026. Antes de crear un modal, mira aquí si ya existe uno para ese uso.

## Lo que hay

| Uso | Hoy | Pasa a |
|---|---|---|
| Crear movimiento | Página `TransactionForm` (`/transacciones/nueva`), con `TransactionFields` | Se queda como página |
| Editar movimiento o traspaso | `EditTransactionModal`, con `TransactionFields` | Hecho |
| Importar movimientos | `ImportTransactionsModal` | Se queda, sobre `Modal` |
| Crear cuenta | `Modal` en `CreateAccountButton` | `AccountDialog` (crear y editar) |
| Crear y editar banco | `BankDialog` | Hecho |
| Crear y editar categoría | `CategoryDialog` | Hecho |
| Pago automático | `Modal` en `SubscriptionsPage` | `SubscriptionDialog` |
| Viaje | `TripFormDialog` | Hecho |
| Tarjeta de atajo | `CardDialog` | Hecho |
| Apartados (nuevo, objetivo, mover) | Tres `Modal` en `PocketsView` | Hecho |
| Presupuesto del mes | `BudgetPlanEditor`, sobre `Modal` | Hecho |
| Valores del día | `DailyValuesDialog`, sobre `Modal` | Hecho |
| Elegir cuenta, categoría u opción | `AccountPickerSheet`, `CategoryPickerSheet`, `SelectSheet` | Ya comunes: una sola base |
| Elegir país, movimientos | `CountryPickerSheet`, `TripTransactionPicker`, sobre `Modal` | Misma base de selector |
| Personalizar Inicio | `Modal` en `DashboardContent` | Hecho |
| Menú «Más» (móvil e iPad) | `layout/MoreSheet` | Hecho |
| Avisos | `Modal` en `AlertsBell` | Hecho |
| Confirmar borrados | `confirmAction()` | Hecho |

## Piezas a construir, en orden

1. ~~`Modal` (`ui/modal.tsx`): título, cuerpo con desplazamiento y pie fijo. Hoja en móvil, diálogo desde `sm:`.~~ Hecho.
2. ~~Confirmaciones (`ui/confirm-dialog.tsx`).~~ Hecho.
3. ~~Un solo formulario para gasto, ingreso y traspaso (`TransactionFields`).~~ Hecho.
4. ~~`BankDialog`, `CategoryDialog`.~~ Hecho. `AccountDialog` queda para cuando se pueda editar una cuenta.
5. ~~Base común de selectores (`ui/picker-sheet.tsx`).~~ Hecho para cuenta y opciones; categoría y país conservan la suya.

Cada entidad tiene **un** formulario. Crear y editar son el mismo componente.

En pantallas táctiles, al abrir un modal no se enfoca ningún control (lo hace `DialogContent`), para que no salten solos el teclado o un desplegable.
