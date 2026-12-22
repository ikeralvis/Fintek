/**
 * El servidor hace peticiones a la dirección de cada suscripción push, y esa dirección la envía el
 * navegador (o quien escriba en la tabla con su sesión): solo valen servicios de avisos conocidos.
 */
const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
  'push.apple.com',
];

export function isPushEndpoint(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return protocol === 'https:' && port === '' &&
    PUSH_HOSTS.some(host => hostname === host || hostname.endsWith(`.${host}`));
}
