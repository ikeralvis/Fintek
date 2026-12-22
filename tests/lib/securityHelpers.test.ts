import { describe, expect, it } from 'vitest';
import { isPushEndpoint } from '@/lib/push/endpoint';
import { safeNextPath } from '@/lib/safeRedirect';
import { readLimitedText } from '@/lib/shortcutPayment';
import { periodCsv } from '@/lib/statistics';

describe('isPushEndpoint', () => {
  it('acepta los servicios de avisos de los navegadores', () => {
    for (const url of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
      'https://web.push.apple.com/abc',
    ]) expect(isPushEndpoint(url)).toBe(true);
  });

  it('rechaza cualquier otro destino', () => {
    for (const url of [
      'http://fcm.googleapis.com/x',
      'https://127.0.0.1/x',
      'https://fcm.googleapis.com.evil.com/x',
      'https://evilpush.apple.com/x',
      'https://fcm.googleapis.com:8443/x',
      'no es una url',
    ]) expect(isPushEndpoint(url)).toBe(false);
  });
});

describe('safeNextPath', () => {
  it('respeta rutas internas', () => {
    expect(safeNextPath('/dashboard/cuentas?x=1')).toBe('/dashboard/cuentas?x=1');
  });

  it('descarta destinos externos', () => {
    for (const next of [null, 'https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', '@evil.com', '.evil.com'])
      expect(safeNextPath(next)).toBe('/dashboard');
  });
});

describe('readLimitedText', () => {
  const post = (body: string) => new Request('https://app.invalid', { method: 'POST', body });

  it('devuelve el cuerpo si cabe', async () => {
    expect(await readLimitedText(post('café'), 10)).toBe('café');
  });

  it('devuelve null si se pasa', async () => {
    expect(await readLimitedText(post('x'.repeat(11)), 10)).toBeNull();
  });
});

describe('periodCsv', () => {
  it('neutraliza las fórmulas de hoja de cálculo', () => {
    const csv = periodCsv(
      [{ type: 'expense', amount: 5, transaction_date: '2026-01-02', category_id: null, description: '=HYPERLINK("x")' }] as never,
      [],
      '2026-01-01',
      '2026-01-31',
    );
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(';-5,00');
  });
});
