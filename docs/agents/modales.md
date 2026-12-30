# Modales

Antes de crear un modal, mira si ya existe uno para ese uso. Cada entidad tiene **un** formulario: crear y editar son el mismo componente.

| Uso | Componente |
|---|---|
| Crear / editar movimiento o traspaso | Página `TransactionForm` / `EditTransactionModal`, ambos con `TransactionFields` |
| Importar movimientos | `ImportTransactionsModal` |
| Banco, categoría, viaje, tarjeta de atajo | `BankDialog`, `CategoryDialog`, `TripFormDialog`, `CardDialog` |
| Presupuesto del mes, valores del día | `BudgetPlanEditor`, `DailyValuesDialog` |
| Elegir cuenta, categoría u opción | `AccountPickerSheet`, `CategoryPickerSheet`, `SelectSheet` |
| Elegir país o movimientos | `CountryPickerSheet`, `TripTransactionPicker` |
| Compartir como imagen | `ShareImageModal` |
| Confirmar borrados | `confirmAction()` |
| Cualquier otro | `Modal` (`ui/modal.tsx`): hoja en móvil, diálogo desde `sm:` |

En pantallas táctiles, al abrir un modal no se enfoca ningún control (lo hace `DialogContent`), para que no salten solos el teclado o un desplegable.

## Por unificar

- Cuenta: sigue en `CreateAccountButton`; falta `AccountDialog`, cuando se pueda editar una cuenta.
- Pago fijo: vive dentro de `SubscriptionsPage`; falta `SubscriptionDialog`.
- Los selectores de categoría y país no usan la base común (`ui/picker-sheet.tsx`).
