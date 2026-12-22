import { describe, expect, it } from 'vitest';
import { authErrorMessage } from '@/lib/authErrors';

describe('authErrorMessage', () => {
  it('distingue una contraseña filtrada de una débil', () => {
    expect(authErrorMessage({ code: 'weak_password', reasons: ['pwned'] }, 'x')).toContain('filtraciones');
    expect(authErrorMessage({ code: 'weak_password', reasons: ['length'] }, 'x')).toContain('débil');
  });

  it('usa el mensaje por defecto con códigos que no conoce', () => {
    expect(authErrorMessage({ code: 'user_already_exists' }, 'genérico')).toBe('genérico');
    expect(authErrorMessage(null, 'genérico')).toBe('genérico');
  });
});
