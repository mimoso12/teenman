/**
 * Constantes e tipos compartilhados do painel /admin entre Server e Client Components.
 * Este arquivo NÃO pode ter 'use client': valores exportados de um módulo cliente viram
 * referências de cliente no build de produção e deixam de ser arrays/objetos no servidor
 * (ex.: "TAB_IDS.includes is not a function").
 */
export const TABS = [
  {group: 'Visão geral', items: [{id: 'painel', label: 'Painel'}]},
  {group: 'Pessoas', items: [{id: 'contas', label: 'Contas'}, {id: 'verificacoes', label: 'Verificações'}]},
  {group: 'Moderação', items: [{id: 'denuncias', label: 'Denúncias'}, {id: 'salas', label: 'Salas ao vivo'}, {id: 'contestacoes', label: 'Contestações'}]},
  {group: 'Jurídico', items: [{id: 'lgpd', label: 'Pedidos LGPD'}, {id: 'monetizacao', label: 'Monetização'}, {id: 'anpd', label: 'Incidentes ANPD'}]},
  {group: 'Auditoria', items: [{id: 'logs', label: 'Logs do sistema'}]},
] as const;

export type TabId = (typeof TABS)[number]['items'][number]['id'];
export const TAB_IDS: readonly TabId[] = TABS.flatMap(group => group.items.map(item => item.id));
export const DEFAULT_TAB: TabId = 'painel';
export const isTabId = (value: unknown): value is TabId => typeof value === 'string' && (TAB_IDS as readonly string[]).includes(value);

export const REPORT_STATUS: Record<string, string> = {pending: 'Abertas', actioned: 'Com medida', dismissed: 'Arquivadas', bad_faith: 'Má-fé', all: 'Todas'};
export const isReportStatus = (value: unknown): value is string => typeof value === 'string' && Object.hasOwn(REPORT_STATUS, value);

const DAY_MS = 86_400_000;
/** Janelas legais para a contagem regressiva (contestação 15 dias, LGPD 15, exclusão 30). */
export const WINDOW = {appeal: 15 * DAY_MS, lgpd: 15 * DAY_MS, deletion: 30 * DAY_MS};

/** Data/hora em Brasília, ou "—". */
export const when = (value: string | null | undefined, withTime = true) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', withTime
    ? {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'}
    : {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo'});
};
