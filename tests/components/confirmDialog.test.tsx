import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog, confirmAction } from '@/components/ui/confirm-dialog';

afterEach(cleanup);

describe('confirmAction', () => {
  it.each([['Eliminar', true], ['Cancelar', false]])('al pulsar %s responde %s', async (button, expected) => {
    render(<ConfirmDialog />);
    let answer!: Promise<boolean>;
    act(() => { answer = confirmAction({ title: '¿Eliminar?' }); });
    await userEvent.click(await screen.findByRole('button', { name: button }));
    await expect(answer).resolves.toBe(expected);
  });

  it('responde false si no hay diálogo montado', async () => {
    await expect(confirmAction({ title: 'x' })).resolves.toBe(false);
  });
});
