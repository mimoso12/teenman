import Link from 'next/link';
import type {SupabaseClient} from '@supabase/supabase-js';
import './admin.css';
import AdminShell, {TAB_IDS, type TabId} from '../../components/admin/admin-shell';
import AccountsPanel from '../../components/admin/accounts-panel';
import VerificationPanel from '../../components/admin/verification-panel';
import {AppealsPanel, ReportsPanel, RoomsPanel} from '../../components/admin/moderation-panels';
import {IncidentsPanel, LgpdPanel, MonetizationPanel} from '../../components/admin/legal-panels';
import {DeadlineRail, Empty} from '../../components/admin/admin-ui';
import {requireAdminPage, audit} from '../../lib/admin/server';
import {accounts, appealList, dashboard, incidentList, lgpdList, liveRooms, logList, monetizationData, reportQueue, teenAccounts, verificationQueue} from '../../lib/admin/data';
import {LOG_CATEGORIES} from '../../lib/admin/rules';
import {livekitConfig} from '../../lib/livekit-server';

export const metadata = {title: 'Estúdio de controle | Apollux', robots: {index: false, follow: false}};
export const dynamic = 'force-dynamic';

async function navCounts(admin: SupabaseClient) {
  const count = async (table: string, column: string, values: string[]) => {
    const {count: total, error} = await admin.from(table).select('id', {count: 'exact', head: true}).in(column, values);
    return error ? null : total ?? 0;
  };
  const [verificacoes, denuncias, contestacoes, lgpd, monetizacao, anpd] = await Promise.all([
    count('verifications', 'status', ['pending']), count('reports', 'status', ['pending']), count('appeals', 'status', ['open']),
    count('lgpd_requests', 'status', ['open', 'in_progress']), count('monetization_applications', 'status', ['pending']), count('security_incidents', 'status', ['open']),
  ]);
  return {verificacoes, denuncias, contestacoes, lgpd, monetizacao, anpd};
}

export default async function AdminPage({searchParams}: PageProps<'/admin'>) {
  const {admin, staff, ctx} = await requireAdminPage();
  const params = await searchParams;
  const pick = (key: string) => { const value = params[key]; return typeof value === 'string' ? value : ''; };
  const tab: TabId = TAB_IDS.includes(pick('tab') as TabId) ? pick('tab') as TabId : 'painel';

  if (!admin) return <AdminShell tab={tab} counts={{}} staff={staff}>
    <Empty>Defina SUPABASE_SERVICE_ROLE_KEY no servidor: sem ela o painel não consegue ler as filas.</Empty>
  </AdminShell>;

  await audit(admin, staff, ctx, {category: 'security_access', action: 'admin.viewed', targetType: 'tab', targetId: tab});
  const counts = await navCounts(admin);
  return <AdminShell tab={tab} counts={counts} staff={{email: staff.email, role: staff.role}}>
    {await renderTab(tab, admin, pick)}
  </AdminShell>;
}

async function renderTab(tab: TabId, admin: SupabaseClient, pick: (key: string) => string) {
  switch (tab) {
    case 'contas': return <AccountsPanel rows={await accounts(admin)} initialId={pick('conta') || undefined}/>;
    case 'verificacoes': {
      const [items, teens] = await Promise.all([verificationQueue(admin), teenAccounts(admin)]);
      return <VerificationPanel items={items} teens={teens}/>;
    }
    case 'denuncias': {
      const status = ['pending', 'actioned', 'dismissed', 'bad_faith', 'all'].includes(pick('status')) ? pick('status') : 'pending';
      return <ReportsPanel items={await reportQueue(admin, status)} status={status}/>;
    }
    case 'salas': return <RoomsPanel rooms={await liveRooms(admin)} liveKit={Boolean(livekitConfig())}/>;
    case 'contestacoes': return <AppealsPanel items={await appealList(admin)}/>;
    case 'lgpd': return <LgpdPanel items={await lgpdList(admin)}/>;
    case 'monetizacao': return <MonetizationPanel data={await monetizationData(admin)}/>;
    case 'anpd': return <IncidentsPanel items={await incidentList(admin)}/>;
    case 'logs': return <Logs admin={admin} pick={pick}/>;
    default: return <Dashboard admin={admin}/>;
  }
}

/* ---------------- Painel executivo ---------------- */
async function Dashboard({admin}: {admin: SupabaseClient}) {
  const {metrics: m, deadlines, tablesMissing} = await dashboard(admin);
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
    {tablesMissing && <Empty>Parte das tabelas do painel ainda não existe. Rode <code>supabase/admin-moderation.sql</code> no SQL Editor do Supabase.</Empty>}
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
async function Logs({admin, pick}: {admin: SupabaseClient; pick: (key: string) => string}) {
  const filters = {category: pick('cat') in LOG_CATEGORIES ? pick('cat') : '', q: pick('q').slice(0, 80), from: /^\d{4}-\d{2}-\d{2}$/.test(pick('de')) ? pick('de') : '', to: /^\d{4}-\d{2}-\d{2}$/.test(pick('ate')) ? pick('ate') : ''};
  const rows = await logList(admin, filters);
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
    {rows === null ? <Empty>A tabela audit_logs não existe ainda. Rode <code>supabase/admin-moderation.sql</code>.</Empty>
      : rows.length === 0 ? <Empty>Nenhum registro com esses filtros.</Empty>
      : <div className="adm-table-wrap"><table className="adm-table adm-logs">
        <thead><tr><th scope="col">Quando</th><th scope="col">Categoria</th><th scope="col">Ação</th><th scope="col">Ator</th><th scope="col">Alvo</th><th scope="col">Motivo e metadados</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td className="adm-mono-cell"><time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'})}</time></td>
          <td><span className={`adm-tag cat-${row.category}`}>{LOG_CATEGORIES[row.category] || row.category}</span></td>
          <td className="adm-mono-cell">{row.action}</td>
          <td>{row.actor_email || 'Sistema'}</td>
          <td>{row.target_user_id ? <Link className="adm-link" href={`/admin?tab=contas&conta=${row.target_user_id}`}>{row.target_user_id.slice(0, 8)}</Link> : null}{row.target_type ? <small className="adm-sub">{row.target_type} {row.target_id ? String(row.target_id).slice(0, 12) : ''}</small> : null}</td>
          <td>{row.reason && <p className="adm-log-reason">{row.reason}</p>}
            <details className="adm-meta"><summary>Metadados</summary><pre>{JSON.stringify({...row.metadata, ip_hash: row.ip_hash ? `${String(row.ip_hash).slice(0, 12)}…` : null, user_agent: row.user_agent, retention_until: row.retention_until}, null, 2)}</pre></details></td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
