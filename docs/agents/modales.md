# Modales: inventario y plan para unificarlos

Fecha: 30 de diciembre de 2026. Antes de crear un modal, mira aquí si ya existe uno para ese uso.

## Lo que hay

| Uso | Hoy | Pasa a |
|---|---|---|
| Crear movimiento | Página `TransactionForm` (`/transacciones/nueva`) | `TransactionDialog` |
| Editar movimiento | `EditTransactionModal` | `TransactionDialog` |
| Editar traspaso | `EditTransferModal` | `TransactionDialog` |
| Importar movimientos | `ImportTransactionsModal` | Se queda, sobre `Modal` |
| Crear cuenta | `Modal` en `CreateAccountButton` | `AccountDialog` (crear y editar) |
| Crear y editar banco | Dos `Modal` en `BanksManager` | `BankDialog` |
| Editar categoría | `Modal` en `CategoriesManager` (crear va en la página) | `CategoryDialog` |
| Pago automático | Diálogo en `SubscriptionsPage` | `SubscriptionDialog` |
| Viaje | `TripFormDialog` | Hecho |
| Tarjeta de atajo | `CardDialog` | Hecho |
| Apartados (nuevo, objetivo, mover) | Tres `Modal` en `PocketsView` | Hecho |
| Presupuesto del mes | `BudgetPlanEditor` | Se queda, sobre `Modal` |
| Valores del día | `DailyValuesDialog` | Se queda, sobre `Modal` |
| Elegir cuenta, categoría u opción | `AccountPickerSheet`, `CategoryPickerSheet`, `SelectSheet` | Ya comunes: una sola base |
| Elegir país, movimientos | `CountryPickerSheet`, `TripTransactionPicker` | Misma base de selector |
| Personalizar Inicio | `Modal` en `DashboardContent` | Hecho |
| Menú «Más» (móvil e iPad) | `layout/MoreSheet` | Hecho |
| Avisos | `Dialog` | `Modal` |
| Confirmar borrados | `confirmAction()` | Hecho |

## Piezas a construir, en orden

1. ~~`Modal` (`ui/modal.tsx`): título, cuerpo con desplazamiento y pie fijo. Hoja en móvil, diálogo desde `sm:`.~~ Hecho.
2. ~~Confirmaciones (`ui/confirm-dialog.tsx`).~~ Hecho. `AccountCard` y `TransactionItem`, sin uso, aún llaman a `confirm()`.
3. `TransactionDialog`: un solo formulario para gasto, ingreso y traspaso, al crear y al editar.
4. `AccountDialog`, `BankDialog`, `CategoryDialog`: se abren desde cualquier pantalla.
5. Base común de selectores (buscar, lista agrupada, elegido).

Cada entidad tiene **un** formulario. Crear y editar son el mismo componente.
