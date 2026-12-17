/**
 * Regras do painel administrativo: prazos legais, escala de punições e status derivados.
 * Funções puras, usadas no servidor e no cliente.
 *
 * Prazos:
 * - Contestação de punição: resposta humana em até 15 dias (ECA Digital art. 30; Termos 1.11 e Regras 3.13).
 * - Pedido do titular: confirmação/acesso em até 15 dias (LGPD art. 19, II); exclusão em até 30 dias (Política 2.7).
 * - Incidente de segurança: comunicar ANPD e titulares em até 3 dias úteis (Res. CD/ANPD 15/2024, art. 6º).
 */
import {ageFrom} from '../age-policy';

export const DAY = 86_400_000;
export const APPEAL_DAYS = 15;
export const LGPD_DAYS = 15;
export const LGPD_DELETION_DAYS = 30;
export const ANPD_BUSINESS_DAYS = 3;
export const WARNING_DAYS = 90;
export const BAN_HASH_DAYS = 180;
export const ACCESS_LOG_MONTHS = 6;
export const WARNINGS_TO_SUSPEND = 3;

/* ---------- Dias úteis (feriados nacionais fixos + Sexta-feira Santa) ---------- */
function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}
const FIXED_HOLIDAYS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
export function isBusinessDay(utcMidnight: number) {
  const date = new Date(utcMidnight), weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  const md = date.toISOString().slice(5, 10);
  if (FIXED_HOLIDAYS.includes(md)) return false;
  return utcMidnight !== easter(date.getUTCFullYear()) - 2 * DAY; // Sexta-feira Santa
}
/** Brasília não tem horário de verão desde 2019: UTC-3 fixo. */
const BRT = 3 * 3_600_000;
/** Fim (23:59:59 de Brasília) do N-ésimo dia útil depois da ciência do incidente. */
export function businessDeadline(from: Date | string, days = ANPD_BUSINESS_DAYS) {
  const start = new Date(from).getTime() - BRT;
  let cursor = Math.floor(start / DAY) * DAY, counted = 0;
  while (counted < days) {
    cursor += DAY;
    if (isBusinessDay(cursor)) counted++;
  }
  return new Date(cursor + DAY - 1000 + BRT);
}

/* ---------- Leitura de prazos ---------- */
export type DueTone = 'ok' | 'soon' | 'late' | 'done';
export function dueState(dueAt: string | Date, totalMs: number, now = Date.now(), done = false) {
  const due = new Date(dueAt).getTime(), left = due - now;
  const used = Math.min(1, Math.max(0, 1 - left / totalMs));
  const tone: DueTone = done ? 'done' : left < 0 ? 'late' : left < totalMs * 0.25 ? 'soon' : 'ok';
  return {left, used, tone};
}
export function formatLeft(ms: number) {
  const late = ms < 0, abs = Math.abs(ms);
  const d = Math.floor(abs / DAY), h = Math.floor((abs % DAY) / 3_600_000), m = Math.floor((abs % 3_600_000) / 60_000);
  const text = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}min` : `${m}min`;
  return late ? `${text} em atraso` : `faltam ${text}`;
}

/* ---------- Escala proporcional (Regras 3.13) ---------- */
export type ReportDecision = 'dismiss' | 'bad_faith' | 'light' | 'grave_7' | 'grave_30' | 'gravissima' | 'preserve';
export const REPORT_DECISIONS: {id: ReportDecision; label: string; hint: string; tone: 'quiet' | 'warn' | 'danger' | 'legal'}[] = [
  {id: 'dismiss', label: 'Ignorar', hint: 'Sem violação. A denúncia é arquivada.', tone: 'quiet'},
  {id: 'bad_faith', label: 'Má-fé', hint: 'Denúncia abusiva: aviso para quem denunciou (ECA Digital arts. 32 e 33).', tone: 'quiet'},
  {id: 'light', label: 'Leve: remover e avisar', hint: 'Remove o conteúdo e registra um aviso que vale 90 dias. 3 avisos viram suspensão.', tone: 'warn'},
  {id: 'grave_7', label: 'Grave: suspender 7 dias', hint: 'Remove o conteúdo e restringe publicar e entrar em salas por 7 dias.', tone: 'warn'},
  {id: 'grave_30', label: 'Reincidência: 30 dias', hint: 'Suspensão de 30 dias e corte da monetização no período.', tone: 'danger'},
  {id: 'gravissima', label: 'Gravíssima: banir', hint: 'Banimento, prova preservada e hash de IP/e-mail bloqueando recadastro por 180 dias.', tone: 'danger'},
  {id: 'preserve', label: 'Preservar prova', hint: 'Guarda uma cópia do conteúdo para as autoridades (ECA Digital art. 27). Não fecha a denúncia.', tone: 'legal'},
];
export const SEVERITY_OF: Record<ReportDecision, string> = {
  dismiss: 'none', bad_faith: 'bad_faith', light: 'light', grave_7: 'grave', grave_30: 'grave_repeat', gravissima: 'gravissima', preserve: 'none',
};

/* ---------- Contas ---------- */
export type AgeBand = 'teen_linked' | 'teen' | 'adult' | 'unknown';
export type AccountStatus = 'active' | 'guardian' | 'review' | 'suspended' | 'banned';
export type AccountKindFilter = 'personal' | 'managed_minor' | 'business' | 'admin';
export const AGE_BANDS: Record<AgeBand, string> = {teen_linked: '13 a 15', teen: '16 e 17', adult: '18+', unknown: 'Sem data'};
export const STATUS_LABEL: Record<AccountStatus, string> = {active: 'Ativo', guardian: 'Pendente responsável', review: 'Em análise', suspended: 'Suspenso', banned: 'Banido'};
export const KIND_LABEL: Record<AccountKindFilter, string> = {personal: 'Pessoal', managed_minor: 'Artista mirim', business: 'Empresa', admin: 'Equipe'};
export const ROLE_LABEL: Record<string, string> = {member: 'Membro', moderator: 'Moderação', legal: 'Jurídico', admin: 'Administração'};

export function ageBand(meta: Record<string, unknown>): AgeBand {
  const age = ageFrom(meta.birth_date);
  if (age === null) return 'unknown';
  return age < 16 ? 'teen_linked' : age < 18 ? 'teen' : 'adult';
}
export function accountStatus(meta: Record<string, unknown>, profile: {is_banned?: boolean | null; suspended_until?: string | null} | null, now = Date.now()): AccountStatus {
  if (profile?.is_banned || meta.banned) return 'banned';
  if (profile?.suspended_until && Date.parse(profile.suspended_until) > now) return 'suspended';
  if (meta.age_group === 'teen_linked' && meta.guardian_status !== 'confirmed') return 'guardian';
  if ((meta.account_kind === 'business' || meta.account_kind === 'managed_minor') && meta.account_review !== 'approved') return 'review';
  return 'active';
}

/* ---------- Diversos ---------- */
export const LGPD_KIND_LABEL: Record<string, string> = {
  confirmation: 'Confirmação', access: 'Acesso', portability: 'Portabilidade', correction: 'Correção',
  deletion: 'Exclusão', revocation: 'Revogação do consentimento', information: 'Informação sobre compartilhamento',
};
export const lgpdWindow = (kind: string) => (kind === 'deletion' ? LGPD_DELETION_DAYS : LGPD_DAYS) * DAY;
export const LOG_CATEGORIES: Record<string, string> = {
  moderation: 'Moderação', accounts_legal: 'Contas e aceite legal', security_access: 'Segurança e acessos', lgpd_monetization: 'LGPD e monetização',
};
export const SEVERITY_LABEL: Record<string, string> = {low: 'Baixa', medium: 'Média', high: 'Alta', critical: 'Crítica'};
export const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const cleanText = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
