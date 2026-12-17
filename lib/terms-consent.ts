/**
 * Versão dos Termos/Política em vigor e registro do aceite (LGPD art. 8º, §2º:
 * cabe ao controlador provar o consentimento). O aceite fica em user_metadata.
 */
export const TERMS_VERSION = '2026-12-17';
export const TERMS_UPDATED = '17 de dezembro de 2026';
export const MIN_AGE = 16;
export const TERMS_COOKIE = 'apollux_terms';

export function termsMetadata(version = TERMS_VERSION) {
  return {terms_version: version, terms_accepted_at: new Date().toISOString(), age_confirmed: MIN_AGE};
}

/**
 * Login social não passa pela nossa API de cadastro: guarda o aceite num cookie curto
 * que o /auth/callback lê e grava na conta.
 */
export function rememberTermsConsent(on: boolean) {
  if (typeof document === 'undefined') return;
  document.cookie = on
    ? `${TERMS_COOKIE}=${TERMS_VERSION}; Path=/; Max-Age=3600; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
    : `${TERMS_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
