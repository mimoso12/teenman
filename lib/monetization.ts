/**
 * Programa de Monetização do Apollux: regras de elegibilidade por idade e repasse.
 * Fonte única para a futura tela de adesão e para o texto em components/legal/monetization-content.tsx.
 *
 * - Menos de 13 anos: monetização proibida em qualquer tipo de conta, inclusive conteúdo
 *   com a imagem habitual de criança abaixo dessa idade (regra do Apollux, mais rígida que a lei).
 * - 13 a 15 anos: só com conta vinculada ao responsável, alvará judicial (ECA art. 149; Decreto
 *   12.880/2026; Res. CNJ 687/2026) e pagamento na conta indicada no alvará ou, se ele não indicar,
 *   numa conta do responsável legal vinculado (Código Civil arts. 1.634, VII, e 1.689 a 1.691).
 * - 16 e 17 anos: em nome próprio e na própria conta. Os ganhos são do adolescente e não ficam
 *   sob administração dos pais (CC art. 1.693, II). Adesão com assistência do responsável (CC art. 4º, I), salvo emancipação.
 * - 18 anos ou mais: em nome próprio (pessoa física ou jurídica).
 */
import {ageFrom} from './age-policy';

export const MONETIZATION_VERSION = '2026-12-17';
export const APOLLUX_SHARE = 0.2;
export const CREATOR_SHARE = 1 - APOLLUX_SHARE;
export const MIN_PAYOUT_BRL = 50;
export const HOLD_DAYS = 30;
export const PAYOUT_DAY = 15;

export type Monetization =
  | {allowed: false; reason: string}
  | {allowed: true; payout: 'guardian_or_court' | 'self'; requires: string[]};

export function monetizationRule(meta: Record<string, unknown>): Monetization {
  const holderAge = ageFrom(meta.birth_date);
  if (holderAge === null) return {allowed: false, reason: 'Informe sua data de nascimento.'};
  if (meta.account_kind === 'managed_minor') {
    const child = meta.child_artist as {birth_date?: string} | undefined;
    const childAge = ageFrom(child?.birth_date);
    if (childAge === null || childAge < 13) return {allowed: false, reason: 'Monetização é proibida para artistas com menos de 13 anos.'};
    return {allowed: true, payout: childAge < 16 ? 'guardian_or_court' : 'self', requires: ['alvara', 'kyc_titular']};
  }
  if (holderAge < 13) return {allowed: false, reason: 'Monetização é proibida para menores de 13 anos.'};
  if (holderAge < 16) {
    if (meta.guardian_status !== 'confirmed') return {allowed: false, reason: 'A conta precisa estar vinculada a um responsável legal.'};
    return {allowed: true, payout: 'guardian_or_court', requires: ['alvara', 'guardian_signature', 'kyc_guardian']};
  }
  if (holderAge < 18) return {allowed: true, payout: 'self', requires: ['guardian_assistance_or_emancipation', 'kyc_self']};
  return {allowed: true, payout: 'self', requires: ['kyc_self']};
}
