# Modales: inventario y plan para unificarlos

Fecha: 30 de diciembre de 2026. Antes de crear un modal, mira aquí si ya existe uno para ese uso.

## Lo que hay

| Uso | Hoy | Pasa a |
|---|---|---|
| Crear movimiento | Página `TransactionForm` (`/transacciones/nueva`) | `TransactionDialog` |
| Editar movimiento | `EditTransactionModal` | `TransactionDialog` |
| Editar traspaso | `EditTransferModal` | `TransactionDialog` |
| Importar movimientos | `ImportTransactionsModal` | Se queda, sobre `Modal` |
| Crear cuenta | Capa a pantalla completa en `CreateAccountButton` | `AccountDialog` (crear y editar) |
| Crear y editar banco | Dos diálogos en `BanksManager` | `BankDialog` |
| Editar categoría | Diálogo en `CategoriesManager` (crear va en la página) | `CategoryDialog` |
| Pago automático | Diálogo en `SubscriptionsPage` | `SubscriptionDialog` |
| Viaje | `TripFormDialog` | Se queda, sobre `Modal` |
| Tarjeta de atajo | `CardDialog` | Se queda, sobre `Modal` |
| Apartados (nuevo, objetivo, mover) | Tres diálogos en `PocketsView` | `PocketDialog` y `AmountDialog` |
| Presupuesto del mes | `BudgetPlanEditor` | Se queda, sobre `Modal` |
| Valores del día | `DailyValuesDialog` | Se queda, sobre `Modal` |
| Elegir cuenta, categoría u opción | `AccountPickerSheet`, `CategoryPickerSheet`, `SelectSheet` | Ya comunes: una sola base |
| Elegir país, movimientos | `CountryPickerSheet`, `TripTransactionPicker` | Misma base de selector |
| Personalizar Inicio | Capa propia en `DashboardContent` | `Modal` |
| Avisos, menú «Más» | `Dialog` | `Modal` |
| Confirmar borrados | Unos 13 `confirm()` del navegador y un diálogo en viajes | `ConfirmDialog` |

## Piezas a construir, en orden

1. `Modal` sobre `ui/dialog`: título, cuerpo con desplazamiento y pie fijo. Hoja en móvil, diálogo desde `sm:`.
2. `ConfirmDialog` y `useConfirm()`: sustituye a todos los `confirm()`.
3. `TransactionDialog`: un solo formulario para gasto, ingreso y traspaso, al crear y al editar.
4. `AccountDialog`, `BankDialog`, `CategoryDialog`: se abren desde cualquier pantalla.
5. Base común de selectores (buscar, lista agrupada, elegido).

Cada entidad tiene **un** formulario. Crear y editar son el mismo componente.
