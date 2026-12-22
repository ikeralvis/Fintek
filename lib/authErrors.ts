/** Mensajes en español para los errores de Supabase Auth que puede provocar el usuario. */
export const LEAKED_PASSWORD_WARNING =
  'Tu contraseña aparece en filtraciones de datos conocidas. Cámbiala en Configuración.';

type AuthErrorLike = { code?: string; reasons?: readonly string[] } | null | undefined;

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  email_not_confirmed: 'Confirma tu correo antes de entrar',
  captcha_failed: 'La comprobación de seguridad ha fallado. Inténtalo de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  over_email_send_rate_limit: 'Se han enviado demasiados correos. Inténtalo más tarde.',
  same_password: 'La contraseña nueva tiene que ser distinta de la actual',
  reauthentication_not_valid: 'El código no es válido o ha caducado',
};

export function authErrorMessage(error: AuthErrorLike, fallback: string): string {
  if (error?.code === 'weak_password') {
    return error.reasons?.includes('pwned')
      ? 'Esa contraseña aparece en filtraciones de datos conocidas. Elige otra.'
      : 'La contraseña es demasiado débil. Usa una más larga y variada.';
  }
  return (error?.code && MESSAGES[error.code]) || fallback;
}
