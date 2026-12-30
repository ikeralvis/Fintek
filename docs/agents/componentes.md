# Catálogo de componentes

Mira las props en el fichero antes de usarlo.

## Elegir y escribir datos

| Necesitas | Usa (`components/ui/`) |
|---|---|
| Cuenta | `AccountPickerSheet`; `BankLogo` (`sm`/`md`/`lg`/`wide`) para identificarla. Fichero `account-picker-sheet.tsx` |
| Campos de un movimiento | `TransactionFields` (`components/dashboard/`), igual al crear y al editar |
| Categoría | `CategoryPickerSheet`; `CategoryIcon` para su icono |
| País | `CountryPickerSheet`; `TripFlag` para su bandera (SVG, no emoji). En `components/dashboard/trips/` |
| Otra lista de opciones | `SelectSheet` (sustituye a `<select>`) |
| Importe protagonista | `AmountHeroInput` |
| Número o importe en un formulario | `NumericInput` |

Un selector nuevo en hoja usa `PickerSheet` (`picker-sheet.tsx`) como marco.

```tsx
<div className="rounded-2xl border border-border divide-y divide-border overflow-hidden">
  <AccountPickerSheet accounts={accounts} value={accountId} onValueChange={setAccountId} label="Cuenta" />
</div>

<CategoryPickerSheet open={open} onClose={() => setOpen(false)}
  categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
```

## Presentación

- `Modal` (`modal.tsx`): el modal por defecto. Hoja inferior en móvil, diálogo desde `sm`, con título, `toolbar` y `footer` fijos. `useOpenKey(open)` reinicia un formulario en cada apertura.
- `PageHeader` (`page-header.tsx`): cabecera de pantalla con volver, título y acción. En móvil, título grande a la izquierda y volver redondo. `back={null}` en las pantallas principales; `children` para buscador o filtros.
- `EmptyState` (`empty-state.tsx`): lista sin datos.
- `Segmented` (`segmented.tsx`): elegir entre pocas opciones. `Switch` (`switch.tsx`): sí o no. `ColorSwatches` (`color-swatches.tsx`).
- `BankDialog`, `CategoryDialog` (`components/dashboard/`): crear y editar. Pasa una `key` nueva en cada apertura.
- Confirmar algo: `await confirmAction({ title, description, confirmLabel })` (`confirm-dialog.tsx`). Nunca `confirm()`.
- `Dialog` (`dialog.tsx`): la base, para lo que `Modal` no cubra.
- `Tabs`, `DropdownMenu`, `Button`, `Card`, `Badge`, `Skeleton`.
- `chart.tsx`: envoltorio de Recharts.
- `ShareImageModal` (`share-image.tsx`): infografía para compartir a partir de `lib/infographic.ts`.
- `ServiceLogo`: logo de un pago recurrente (tamaños `xs` a `lg`). `TransactionSuccess`: confirmación tras guardar.
- `Bars` (barras horizontales de una serie) y `Stat`, en `components/dashboard/trips/shared.tsx`.
- `SwipeActionRow` (`components/dashboard/`): fila con deslizar para editar o borrar.

## Preferencias

`usePreferences()` (`lib/usePreferences.ts`) lee y guarda; la forma y las reglas están en `lib/preferences.ts`.
Para sugerir categoría usa `suggestCategoryId`, no `matchCategoryFromText`.

## Utilidades

`cn`, `formatCurrency`, `formatDate` (`lib/utils.ts`) · `parseAmount`, `parseDate` (`lib/utils/importParsing.ts`) · `lib/utils/localDate.ts` · avisos con `toast` de `sonner`.

## Sin ningún import hoy

`ui/category-picker.tsx`, `ui/IconPicker.tsx`, `ui/input.tsx`, `dashboard/MiniTransactions.tsx`. No partas de ellos.
