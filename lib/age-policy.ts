/**
 * Regras de idade do Apollux.
 * - Menos de 13 anos: não pode ter conta (regra da plataforma, em linha com a LGPD art. 14 e o ECA Digital art. 24, § 4º).
 * - 13 a 15 anos: conta só com vínculo a um responsável legal (ECA Digital art. 24; Código Civil art. 3º).
 * - 16 e 17 anos: conta própria, com assistência do responsável (Código Civil art. 4º, I).
 */
export const MIN_AGE = 13;
export const LINK_AGE = 16;
export const ADULT_AGE = 18;

export type AgeGroup = 'blocked' | 'teen_linked' | 'teen' | 'adult';
export type GuardianStatus = 'pending' | 'confirmed' | 'not_required';

/** Lê "AAAA-MM-DD" e devolve a idade completa em anos, ou null se a data for inválida/futura/absurda. */
export function ageFrom(birthDate: unknown, today = new Date()): number | null {
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d)) age--;
  return age >= 0 && age <= 120 ? age : null;
}

export function ageGroup(age: number): AgeGroup {
  if (age < MIN_AGE) return 'blocked';
  if (age < LINK_AGE) return 'teen_linked';
  if (age < ADULT_AGE) return 'teen';
  return 'adult';
}

export const blockedMessage = `O Apollux é para quem tem ${MIN_AGE} anos ou mais. Crianças têm proteção especial na internet, então não dá para criar uma conta pessoal antes dessa idade.`;
export const actorMessage = 'É ator ou atriz mirim? A conta precisa ser criada pela empresa que te representa (conta Empresa) ou pelo seu responsável legal, no nome dele (conta Artista mirim). Quem opera a conta é sempre um adulto.';

/** Dados de idade que vão para app_metadata (só o servidor escreve ali). */
export function ageMetadata(birthDate: string, group: Exclude<AgeGroup, 'blocked'>) {
  return {birth_date: birthDate, age_group: group, guardian_status: (group === 'teen_linked' ? 'pending' : 'not_required') as GuardianStatus};
}

/**
 * O que trava a entrada no app (proxy e telas de espera).
 * Contas criadas antes do aceite com idade (TERMS cutoff) não são obrigadas a completar agora.
 */
export const AGE_CUTOFF = '2026-12-17T00:00:00Z';
export type Gate = null | 'complete' | 'guardian' | 'review';
export function accessGate(user: {created_at?: string; app_metadata?: Record<string, unknown>} | null): Gate {
  if (!user) return null;
  const meta = user.app_metadata || {};
  if (!meta.birth_date) return user.created_at && user.created_at >= AGE_CUTOFF ? 'complete' : null;
  if (meta.age_group === 'teen_linked' && meta.guardian_status !== 'confirmed') return 'guardian';
  // Empresa e artista mirim: só depois da revisão dos documentos.
  if ((meta.account_kind === 'business' || meta.account_kind === 'managed_minor') && meta.account_review !== 'approved') return 'review';
  return null;
}
export const gatePath = (gate: Gate) => gate === 'complete' ? '/cadastro/completar' : gate === 'guardian' ? '/responsavel/aguardando' : gate === 'review' ? '/verificacao' : null;
