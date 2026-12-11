import { format } from 'date-fns';

/** Hoy en la zona horaria del dispositivo (no en UTC) como yyyy-MM-dd. Para código de cliente. */
export const todayLocal = (now = new Date()) => format(now, 'yyyy-MM-dd');

/**
 * Hoy en España como yyyy-MM-dd. Para el servidor, que corre en UTC y no sabe dónde está el
 * usuario.
 */
export const todayInSpain = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(now);
