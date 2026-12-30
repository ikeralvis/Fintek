# Catálogo de componentes

Mira las props en el fichero antes de usarlo.

## Elegir y escribir datos

| Necesitas | Usa (`components/ui/`) |
|---|---|
| Cuenta | `AccountPickerSheet`; `BankLogo` (`sm`/`md`/`lg`/`wide`) para identificarla. Fichero `account-picker-sheet.tsx` |
| Categoría | `CategoryPickerSheet`; `CategoryIcon` para su icono |
| País | `CountryPickerSheet`; `TripFlag` para su bandera (SVG, no emoji). En `components/dashboard/trips/` |
| Otra lista de opciones | `SelectSheet` (sustituye a `<select>`) |
| Importe protagonista | `AmountHeroInput` |
| Número o importe en un formulario | `NumericInput` |

```tsx
<div className="rounded-2xl border border-border divide-y divide-border overflow-hidden">
  <AccountPickerSheet accounts={accounts} value={accountId} onValueChange={setAccountId} label="Cuenta" />
</div>

<CategoryPickerSheet open={open} onClose={() => setOpen(false)}
  categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
```

## Presentación

- `Modal` (`modal.tsx`): el modal por defecto. Hoja inferior en móvil, diálogo desde `sm`, con título y `footer` fijos.
- Confirmar algo: `await confirmAction({ title, description, confirmLabel })` (`confirm-dialog.tsx`). Nunca `confirm()`.
- `Dialog` (`dialog.tsx`): la base, para lo que `Modal` no cubra.
- `Tabs`, `DropdownMenu`, `Button`, `Card`, `Badge`, `Skeleton`.
- `chart.tsx`: envoltorio de Recharts.
- `ServiceLogo`: logo de un pago recurrente. `TransactionSuccess`: confirmación tras guardar.
- `Segmented` (control de pestañas pequeño), `Bars` (barras horizontales de una serie) y `Stat`, en `components/dashboard/trips/shared.tsx`.
- `SwipeActionRow` (`components/dashboard/`): fila con deslizar para editar o borrar.

## Utilidades

`cn`, `formatCurrency`, `formatDate` (`lib/utils.ts`) · `parseAmount`, `parseDate` (`lib/utils/importParsing.ts`) · `lib/utils/localDate.ts` · avisos con `toast` de `sonner`.

## Sin ningún import hoy

`ui/category-picker.tsx`, `ui/IconPicker.tsx`, `ui/input.tsx`, `dashboard/AccountCard.tsx`, `dashboard/MiniTransactions.tsx`, `dashboard/TransactionItem.tsx`. No partas de ellos.
