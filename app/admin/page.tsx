import Link from 'next/link';
import {unstable_rethrow} from 'next/navigation';
import type {SupabaseClient} from '@supabase/supabase-js';
import './admin.css';
// Server Component: de arquivos 'use client' importe só componentes; constantes vêm de lib/admin/constants.
import AdminShell from '../../components/admin/admin-shell';
import {DEFAULT_TAB, isReportStatus, isTabId, type TabId} from '../../lib/admin/constants';
import AccountsPanel from '../../components/admin/accounts-panel';
import VerificationPanel from '../../components/admin/verification-panel';
import {AppealsPanel, ReportsPanel, RoomsPanel} from '../../components/admin/moderation-panels';
import {IncidentsPanel, LgpdPanel, MonetizationPanel} from '../../components/admin/legal-panels';
import {DeadlineRail, Empty} from '../../components/admin/admin-ui';
import {requireAdminPage, audit} from '../../lib/admin/server';
import {accounts, appealList, dashboard, emptyDashboard, incidentList, lgpdList, liveRooms, logList, monetizationData, reportQueue, teenAccounts, verificationQueue, type DashboardData} from '../../lib/admin/data';
import {describe, logDb, safe} from '../../lib/admin/safe';
import {LOG_CATEGORIES} from '../../lib/admin/rules';
import {livekitConfig} from '../../lib/livekit-server';

export const metadata = {title: 'Estúdio de controle | Apollux', robots: {index: false, follow: false}};
export const dynamic = 'force-dynamic';

type Counts = Partial<Record<TabId, number | null>>;

async function navCounts(admin: SupabaseClient): Promise<Counts> {
  const count = async (table: string, values: string[]) => {
    try {
      const {count: total, error} = await admin.from(table).select('id', {count: 'exact', head: true}).in('status', values);
      return logDb(`contagem do menu: ${table}`, error) ? null : total ?? 0;
    } catch (error) {
      console.error(`[admin] contagem do menu ${table} lançou: ${describe(error)}`);
      return null;
    }
  };
  const [verificacoes, denuncias, contestacoes, lgpd, monetizacao, anpd] = await Promise.all([
    count('verifications', ['pending']), count('reports', ['pending']), count('appeals', ['open']),
    count('lgpd_requests', ['open', 'in_progress']), count('monetization_applications', ['pending']), count('security_incidents', ['open']),
  ]);
  return {verificacoes, denuncias, contestacoes, lgpd, monetizacao, anpd};
}

export default async function AdminPage({searchParams}: PageProps<'/admin'>) {
  // Blindagem: sem sessão → "/", sem cargo → "/feed". Os redirects atravessam todos os try/catch (unstable_rethrow).
  const {admin, staff, ctx} = await requireAdminPage();
  const params = await safe('parâmetros da URL', () => searchParams, {} as Record<string, string | string[] | undefined>);
  const pick = (key: string) => { const value = params[key]; return typeof value === 'string' ? value : ''; };
  const requested = pick('tab');
  const tab: TabId = isTabId(requested) ? requested : DEFAULT_TAB;
  const shellStaff = {email: staff.email, role: staff.role};

  if (!admin) {
    console.error('[admin] SUPABASE_SERVICE_ROLE_KEY ou NEXT_PUBLIC_SUPABASE_URL ausente: o painel não consegue ler o banco.');
    return <AdminShell tab={tab} counts={{}} staff={shellStaff}>
      <Empty>Defina SUPABASE_SERVICE_ROLE_KEY no servidor: sem ela o painel não consegue ler as filas.</Empty>
    </AdminShell>;
  }

  await safe('auditoria de acesso', () => audit(admin, staff, ctx, {category: 'security_access', action: 'admin.viewed', targetType: 'tab', targetId: tab}), undefined);
  const counts = await safe('contagens do menu', () => navCounts(admin), {} as Counts);
  let content: React.ReactNode;
  try {
    content = await renderTab(tab, admin, pick);
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[admin] aba "${tab}" falhou: ${describe(error)}`, error instanceof Error ? error.stack : '');
    content = <TabError tab={tab} error={error}/>;
  }
  return <AdminShell tab={tab} counts={counts} staff={shellStaff}>{content}</AdminShell>;
}

/** Cada aba carrega seus dados com fallback vazio: tabela ausente ou vazia nunca vira erro 500. */
async function renderTab(tab: TabId, admin: SupabaseClient, pick: (key: string) => string) {
  switch (tab) {
    case 'contas':
      return <AccountsPanel rows={await safe('aba contas', () => accounts(admin), [])} initialId={pick('conta') || undefined}/>;
    case 'verificacoes': {
      const [items, teens] = await Promise.all([safe('fila de verificações', () => verificationQueue(admin), []), safe('contas de 13 a 15', () => teenAccounts(admin), [])]);
      return <VerificationPanel items={items} teens={teens}/>;
    }
    case 'denuncias': {
      const status = isReportStatus(pick('status')) ? pick('status') : 'pending';
      return <ReportsPanel items={await safe('fila de denúncias', () => reportQueue(admin, status), [])} status={status}/>;
    }
    case 'salas':
      return <RoomsPanel rooms={await safe('salas ao vivo', () => liveRooms(admin), [])} liveKit={Boolean(livekitConfig())}/>;
    case 'contestacoes': return <AppealsPanel items={await safe('contestações', () => appealList(admin), null)}/>;
    case 'lgpd': return <LgpdPanel items={await safe('pedidos LGPD', () => lgpdList(admin), null)}/>;
    case 'monetizacao': return <MonetizationPanel data={await safe('monetização', () => monetizationData(admin), null)}/>;
    case 'anpd': return <IncidentsPanel items={await safe('incidentes ANPD', () => incidentList(admin), null)}/>;
    case 'logs': {
      const filters = {category: pick('cat') in LOG_CATEGORIES ? pick('cat') : '', q: pick('q').slice(0, 80), from: /^\d{4}-\d{2}-\d{2}$/.test(pick('de')) ? pick('de') : '', to: /^\d{4}-\d{2}-\d{2}$/.test(pick('ate')) ? pick('ate') : ''};
      return <Logs rows={await safe('logs do sistema', () => logList(admin, filters), null)} filters={filters}/>;
    }
    default:
      return <Dashboard data={await safe('painel executivo', () => dashboard(admin), emptyDashboard)}/>;
  }
}

function TabError({tab, error}: {tab: string; error: unknown}) {
  return <section className="adm-section">
    <header className="adm-head"><h1>Esta aba não carregou</h1><p>O resto do painel continua funcionando. A causa completa foi registrada no log do servidor.</p></header>
    <div className="adm-tech" role="alert"><p className="adm-tech-label">Mensagem técnica (aba {tab})</p><pre className="adm-tech-msg">{describe(error)}</pre>{error instanceof Error && error.stack ? <details className="adm-meta"><summary>Stack</summary><pre>{error.stack.split(String.fromCharCode(10)).slice(0, 8).join(String.fromCharCode(10))}</pre></details> : null}</div>
  </section>;
}

/* ---------------- Painel executivo ---------------- */
function Dashboard({data: {metrics: m, deadlines, tablesMissing}}: {data: DashboardData}) {
  const n = (value: number | null) => value === null ? '—' : value.toLocaleString('pt-BR');
  const cards: {label: string; value: string; note: string; href: string; hot?: boolean}[] = [
    {label: 'Contas', value: n(m.accounts), note: `${n(m.newThisWeek)} novas nos últimos 7 dias`, href: '/admin?tab=contas'},
    {label: 'Adolescentes de 13 a 15', value: n(m.teens), note: `${n(m.guardianPending)} aguardando o responsável`, href: '/admin?tab=verificacoes', hot: m.guardianPending > 0},
    {label: 'Verificações de idade', value: n(m.verifications), note: 'na fila, com imagem guardada até a decisão', href: '/admin?tab=verificacoes', hot: Boolean(m.verifications)},
    {label: 'Denúncias abertas', value: n(m.reports), note: 'esperando medida humana', href: '/admin?tab=denuncias', hot: Boolean(m.reports)},
    {label: 'Contestações', value: n(m.appeals), note: 'prazo de 15 dias cada', href: '/admin?tab=contestacoes', hot: Boolean(m.appeals)},
    {label: 'Pedidos LGPD', value: n(m.lgpd), note: '15 dias (acesso) ou 30 (exclusão)', href: '/admin?tab=lgpd', hot: Boolean(m.lgpd)},
    {label: 'Salas ao vivo', value: n(m.liveRooms), note: 'com chamada ativa agora', href: '/admin?tab=salas'},
    {label: 'Adesões de monetização', value: n(m.monetizationPending), note: `${n(m.monetizationApproved)} criadores aprovados`, href: '/admin?tab=monetizacao', hot: Boolean(m.monetizationPending)},
  ];
  return <section className="adm-section" aria-labelledby="painel-h">
    <header className="adm-head adm-hero">
      <h1 id="painel-h">O que vence primeiro</h1>
      <p>Prazos legais correndo agora. A barra enche conforme o prazo se esgota.</p>
    </header>
    {tablesMissing && <Empty>Parte das tabelas do painel ainda não existe ou não pôde ser lida. Rode <code>supabase/admin-moderation.sql</code> no SQL Editor do Supabase; a causa exata está no log do servidor (linhas que começam com [admin]).</Empty>}
    <DeadlineRail items={deadlines}/>
    {m.incidents ? <Link href="/admin?tab=anpd" className="adm-alert">{m.incidents} incidente{m.incidents > 1 ? 's' : ''} de segurança em aberto. Confira o prazo de 3 dias úteis da ANPD.</Link> : null}
    <div className="adm-metrics">
      {cards.map(card => <Link key={card.label} href={card.href} className={`adm-metric${card.hot ? ' is-hot' : ''}`}>
        <span className="adm-metric-label">{card.label}</span>
        <strong>{card.value}</strong>
        <span className="adm-metric-note">{card.note}</span>
      </Link>)}
    </div>
  </section>;
}

/* ---------------- Logs ---------------- */
type LogRow = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function Logs({rows, filters}: {rows: LogRow[] | null; filters: {category: string; q: string; from: string; to: string}}) {
  const stamp = (value: unknown) => { const date = new Date(String(value)); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'}); };
  return <section className="adm-section" aria-labelledby="logs-h">
    <header className="adm-head">
      <h1 id="logs-h">Logs do sistema</h1>
      <p>Trilha imutável: nenhum registro pode ser editado ou apagado pelo app. Logs de acesso são guardados por 6 meses (Marco Civil art. 15) e descartados depois; os demais ficam enquanto houver obrigação legal. IPs aparecem só como hash.</p>
    </header>
    <form className="adm-filters" method="get" action="/admin" role="search">
      <input type="hidden" name="tab" value="logs"/>
      <label className="adm-search"><span className="sr-only">Buscar nos logs</span><input name="q" defaultValue={filters.q} placeholder="Ação, motivo, e-mail do ator ou ID"/></label>
      <label className="adm-select"><span>Categoria</span><select name="cat" defaultValue={filters.category}><option value="">Todas</option>{Object.entries(LOG_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="adm-select"><span>De</span><input type="date" name="de" defaultValue={filters.from}/></label>
      <label className="adm-select"><span>Até</span><input type="date" name="ate" defaultValue={filters.to}/></label>
      <button type="submit" className="adm-btn is-sm">Filtrar</button>
    </form>
    {rows === null ? <Empty>Não foi possível ler audit_logs (tabela ausente ou erro de consulta: veja o log do servidor). Rode <code>supabase/admin-moderation.sql</code>.</Empty>
      : rows.length === 0 ? <Empty>Nenhum registro com esses filtros.</Empty>
      : <div className="adm-table-wrap"><table className="adm-table adm-logs">
        <thead><tr><th scope="col">Quando</th><th scope="col">Categoria</th><th scope="col">Ação</th><th scope="col">Ator</th><th scope="col">Alvo</th><th scope="col">Motivo e metadados</th></tr></thead>
        <tbody>{rows.map(row => <tr key={String(row.id)}>
          <td className="adm-mono-cell"><time dateTime={String(row.created_at)}>{stamp(row.created_at)}</time></td>
          <td><span className={`adm-tag cat-${row.category}`}>{LOG_CATEGORIES[row.category] || String(row.category)}</span></td>
          <td className="adm-mono-cell">{String(row.action ?? '')}</td>
          <td>{row.actor_email || 'Sistema'}</td>
          <td>{row.target_user_id ? <Link className="adm-link" href={`/admin?tab=contas&conta=${row.target_user_id}`}>{String(row.target_user_id).slice(0, 8)}</Link> : null}{row.target_type ? <small className="adm-sub">{String(row.target_type)} {row.target_id ? String(row.target_id).slice(0, 12) : ''}</small> : null}</td>
          <td>{row.reason && <p className="adm-log-reason">{String(row.reason)}</p>}
            <details className="adm-meta"><summary>Metadados</summary><pre>{JSON.stringify({...(row.metadata && typeof row.metadata === 'object' ? row.metadata : {}), ip_hash: row.ip_hash ? `${String(row.ip_hash).slice(0, 12)}…` : null, user_agent: row.user_agent ?? null, retention_until: row.retention_until ?? null}, null, 2)}</pre></details></td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
