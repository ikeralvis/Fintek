/**
 * Recibe un pago desde un atajo del móvil y lo deja PENDIENTE de confirmar.
 *
 * No usa cookies: se autentica con el token personal (Authorization: Bearer ftk_…). Ese token solo
 * sirve para esto: no permite leer datos ni tocar saldos.
 */
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/push/sendToUser';
import { bearerToken, hashToken, parsePayment, readLimitedText } from '@/lib/shortcutPayment';

const MAX_BODY = 2_000;
const MAX_PER_DAY = 100;
/** Atajos a veces dispara dos veces el mismo pago. */
const REPEAT_WINDOW_MS = 2 * 60_000;

const reply = (status: number, message: string) =>
  NextResponse.json({ ok: status < 300, message }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const token = bearerToken(request.headers.get('authorization'));
  if (!token) return reply(401, 'Token no válido');

  const raw = await readLimitedText(request, MAX_BODY);
  if (raw === null) return reply(413, 'Petición demasiado grande');

  try {
    // service_role se salta RLS: todo lo que sigue se filtra por el dueño del token.
    const supabase = createAdminClient();
    const { data: owner, error: tokenError } = await supabase
      .from('api_tokens')
      .select('id, user_id, account_id')
      .eq('token_hash', hashToken(token))
      .maybeSingle();
    if (tokenError) throw tokenError;
    if (!owner) return reply(401, 'Token no válido');

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply(400, 'El cuerpo tiene que ser JSON');
    }
    const payment = parsePayment(body);
    if (!payment) return reply(422, 'Falta el importe o el comercio');

    const now = Date.now();
    const { data: recent, error: recentError } = await supabase
      .from('pending_transactions')
      .select('account_id, amount, description, created_at')
      .eq('user_id', owner.user_id)
      .gte('created_at', new Date(now - 86_400_000).toISOString())
      .order('created_at', { ascending: false })
      .limit(MAX_PER_DAY);
    if (recentError) throw recentError;

    const repeated = recent?.some(r =>
      now - Date.parse(r.created_at) < REPEAT_WINDOW_MS &&
      // Con varios atajos, dos pagos iguales desde cuentas distintas son dos pagos.
      r.account_id === owner.account_id &&
      (r.amount === null ? null : Number(r.amount)) === payment.amount &&
      r.description === payment.description);
    if (repeated) return reply(200, 'Ese pago ya estaba apuntado');
    if ((recent?.length ?? 0) >= MAX_PER_DAY) return reply(429, 'Demasiados pagos en un día');

    const { error: insertError } = await supabase
      .from('pending_transactions')
      .insert({ ...payment, user_id: owner.user_id, account_id: owner.account_id });
    if (insertError) throw insertError;

    await supabase.from('api_tokens').update({ last_used_at: new Date(now).toISOString() }).eq('id', owner.id);

    const amountText = payment.amount === null
      ? 'Sin importe'
      : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(payment.amount);
    // El pago ya está guardado: que falle el aviso no debe hacer que el atajo lo reintente.
    await sendPushToUser(supabase, owner.user_id, {
      title: 'Pago pendiente de confirmar',
      body: `${amountText} · ${payment.description}`,
      url: '/dashboard/pendientes',
      tag: 'pending-payments',
    }).catch(err => console.error('Push de pago pendiente:', err));

    return reply(201, `Apuntado como pendiente: ${amountText} · ${payment.description}`);
  } catch (err) {
    console.error('Error en el atajo de pagos:', err);
    return reply(500, 'No se pudo guardar el pago');
  }
}
