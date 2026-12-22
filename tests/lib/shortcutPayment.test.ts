// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  owner: null as null | { id: string; user_id: string; account_id: string },
  recent: [] as { account_id: string; amount: number | null; description: string; created_at: string }[],
  inserted: [] as Record<string, unknown>[],
  pushes: [] as unknown[],
}));

vi.mock('@/lib/push/sendToUser', () => ({
  sendPushToUser: async (...args: unknown[]) => { state.pushes.push(args[2]); },
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from(table: string) {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        gte: () => chain,
        order: () => chain,
        update: () => chain,
        maybeSingle: async () => ({ data: state.owner, error: null }),
        limit: async () => ({ data: state.recent, error: null }),
        insert: async (row: Record<string, unknown>) => {
          if (table === 'pending_transactions') state.inserted.push(row);
          return { error: null };
        },
      };
      return chain;
    },
  }),
}));

import { POST } from '@/app/api/shortcuts/payment/route';
import { bearerToken, createToken, hashToken, parsePayment } from '@/lib/shortcutPayment';

const token = createToken();
const send = (body: unknown, auth: string | null = `Bearer ${token}`) =>
  POST(new Request('http://localhost/api/shortcuts/payment', {
    method: 'POST',
    headers: auth ? { authorization: auth } : {},
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));

beforeEach(() => {
  state.owner = { id: 't1', user_id: 'u1', account_id: 'a1' };
  state.recent = [];
  state.inserted = [];
  state.pushes = [];
});

describe('parsePayment', () => {
  const now = new Date('2026-03-05T12:00:00Z');

  it('acepta el importe como lo manda Atajos', () => {
    expect(parsePayment({ amount: '12,50 €', merchant: ' Mercadona ', card: 'Visa' }, now))
      .toEqual({ amount: 12.5, description: 'Mercadona', transaction_date: '2026-03-05', card: 'Visa' });
  });

  it('si llega sin importe, lo deja para rellenar', () => {
    expect(parsePayment({ amount: '0', merchant: 'Bar' }, now)?.amount).toBeNull();
  });

  it('rechaza lo que no tiene nada que apuntar', () => {
    expect(parsePayment({ amount: '', merchant: '' }, now)).toBeNull();
    expect(parsePayment({ amount: { a: 1 } }, now)).toBeNull();
    expect(parsePayment('hola', now)).toBeNull();
  });
});

describe('token', () => {
  it('solo reconoce su formato y se guarda como huella', () => {
    expect(bearerToken(`Bearer ${token}`)).toBe(token);
    expect(bearerToken('Bearer abc')).toBeNull();
    expect(bearerToken(null)).toBeNull();
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toContain(token);
  });
});

describe('POST /api/shortcuts/payment', () => {
  it('guarda el pago como pendiente a nombre del dueño del token y avisa', async () => {
    const res = await send({ amount: '12.50', merchant: 'Mercadona', user_id: 'otro' });
    expect(res.status).toBe(201);
    expect(state.inserted).toEqual([expect.objectContaining({ user_id: 'u1', account_id: 'a1', amount: 12.5 })]);
    expect(state.pushes).toHaveLength(1);
  });

  it('rechaza sin token o con un token desconocido', async () => {
    expect((await send({ amount: 1 }, null)).status).toBe(401);
    state.owner = null;
    expect((await send({ amount: 1 })).status).toBe(401);
    expect(state.inserted).toHaveLength(0);
  });

  it('rechaza cuerpos enormes o que no son JSON', async () => {
    expect((await send({ merchant: 'x'.repeat(5000) })).status).toBe(413);
    expect((await send('no es json')).status).toBe(400);
    expect(state.inserted).toHaveLength(0);
  });

  it('no repite el mismo pago si el atajo dispara dos veces', async () => {
    state.recent = [{ account_id: 'a1', amount: 12.5, description: 'Mercadona', created_at: new Date().toISOString() }];
    expect((await send({ amount: '12,50', merchant: 'Mercadona' })).status).toBe(200);
    expect(state.inserted).toHaveLength(0);
  });

  it('no confunde pagos iguales de atajos con cuentas distintas', async () => {
    state.recent = [{ account_id: 'a2', amount: 12.5, description: 'Mercadona', created_at: new Date().toISOString() }];
    expect((await send({ amount: '12,50', merchant: 'Mercadona' })).status).toBe(201);
  });

  it('tiene un tope diario', async () => {
    state.recent = Array.from({ length: 100 }, (_, i) => ({ account_id: 'a1', amount: i + 1, description: 'x', created_at: '2000-01-01T00:00:00Z' }));
    expect((await send({ amount: 3, merchant: 'Bar' })).status).toBe(429);
  });
});
