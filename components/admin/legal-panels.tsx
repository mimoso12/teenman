'use client';
import {useState} from 'react';
import {Download} from 'lucide-react';
import {brl, businessDeadline, LGPD_KIND_LABEL, lgpdWindow, SEVERITY_LABEL} from '../../lib/admin/rules';
import {Countdown, DueBar, Empty, Feedback, Tone, useAdminAction, when} from './admin-ui';
import {Missing} from './moderation-panels';

const iso = (local: string) => local ? new Date(local).toISOString() : '';
type Person = {name: string; username: string} | null;

/* ---------------- LGPD ---------------- */
type LgpdRow = {id: string; user_id: string | null; requester_email: string; requester_is_guardian: boolean; kind: string; details: string | null; status: string;
  response: string | null; received_at: string; due_at: string; handled_at: string | null; person: Person};

export function LgpdPanel({items}: {items: LgpdRow[] | null}) {
  const {busy, msg, run} = useAdminAction();
  const [form, setForm] = useState({user: '', email: '', kind: 'access', details: '', receivedAt: '', guardian: false});
  if (items === null) return <Missing/>;
  const open = items.filter(item => item.status === 'open' || item.status === 'in_progress');
  return <section className="adm-section" aria-labelledby="lgpd-h">
    <header className="adm-head">
      <h1 id="lgpd-h">Pedidos LGPD</h1>
      <p>Direitos do titular (LGPD art. 18). Acesso e portabilidade em até 15 dias com o JSON completo; exclusão definitiva em até 30 dias. {open.length} em aberto.</p>
    </header>
    <details className="adm-card adm-new">
      <summary>Registrar pedido recebido</summary>
      <form className="adm-form" onSubmit={async event => { event.preventDefault(); const result = await run('/api/admin/lgpd', {op: 'create', ...form, receivedAt: iso(form.receivedAt)}); if (result.ok) setForm({...form, user: '', email: '', details: ''}); }}>
        <div className="adm-grid2">
          <label className="adm-field"><span>E-mail de quem pediu</span><input type="email" value={form.email} onChange={event => setForm({...form, email: event.target.value})} required/></label>
          <label className="adm-field"><span>Conta (opcional: ID ou @usuário)</span><input value={form.user} onChange={event => setForm({...form, user: event.target.value})}/></label>
          <label className="adm-field"><span>Tipo</span><select value={form.kind} onChange={event => setForm({...form, kind: event.target.value})}>{Object.entries(LGPD_KIND_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="adm-field"><span>Recebido em</span><input type="datetime-local" value={form.receivedAt} onChange={event => setForm({...form, receivedAt: event.target.value})}/></label>
        </div>
        <label className="adm-field"><span>Detalhes</span><textarea rows={2} value={form.details} onChange={event => setForm({...form, details: event.target.value})}/></label>
        <label className="adm-check"><input type="checkbox" checked={form.guardian} onChange={event => setForm({...form, guardian: event.target.checked})}/>Pedido feito pelo responsável vinculado</label>
        <button type="submit" className="adm-btn" disabled={busy}>Registrar pedido</button>
      </form>
      <Feedback msg={msg}/>
    </details>
    {items.length === 0 ? <Empty>Nenhum pedido registrado.</Empty> : <div className="adm-stack">{items.map(item => <LgpdCard key={item.id} item={item}/>)}</div>}
  </section>;
}

function LgpdCard({item}: {item: LgpdRow}) {
  const {busy, msg, run} = useAdminAction();
  const [response, setResponse] = useState(''), [confirm, setConfirm] = useState('');
  const closed = item.status === 'done' || item.status === 'rejected';
  const deletion = item.kind === 'deletion', exportable = ['access', 'portability', 'confirmation'].includes(item.kind) && item.user_id;
  return <article className="adm-card">
    <header>
      <div><h3>{LGPD_KIND_LABEL[item.kind] || item.kind}</h3><p>{item.requester_email}{item.requester_is_guardian ? ', responsável' : ''}{item.person ? `, conta ${item.person.name}` : ', sem conta vinculada'}</p></div>
      {closed ? <Tone tone="muted">{item.status === 'done' ? `Atendido ${when(item.handled_at, false)}` : 'Recusado'}</Tone> : <Countdown dueAt={item.due_at} totalMs={lgpdWindow(item.kind)}/>}
    </header>
    {!closed && <DueBar dueAt={item.due_at} startAt={item.received_at}/>}
    {item.details && <blockquote className="adm-quote">{item.details}</blockquote>}
    {item.response && <p className="adm-reason"><span>Resposta</span>{item.response}</p>}
    {!closed && <div className="adm-form">
      {exportable && <a className="adm-btn is-ghost adm-inline" href={`/api/admin/accounts/${item.user_id}/export?request=${item.id}`} download><Download size={16} aria-hidden="true"/>Gerar JSON do titular</a>}
      <label className="adm-field"><span>Resposta ao titular</span><textarea rows={2} value={response} onChange={event => setResponse(event.target.value)} maxLength={4000}/></label>
      {deletion && <label className="adm-field"><span>Digite EXCLUIR para apagar a conta e os dados</span><input value={confirm} onChange={event => setConfirm(event.target.value)} autoComplete="off"/></label>}
      <div className="adm-row">
        {item.status === 'open' && <button type="button" className="adm-btn is-ghost" disabled={busy} onClick={() => void run('/api/admin/lgpd', {op: 'progress', id: item.id})}>Iniciar atendimento</button>}
        <button type="button" className={`adm-btn${deletion ? ' is-danger' : ''}`} disabled={busy || (deletion && confirm !== 'EXCLUIR')} onClick={() => void run('/api/admin/lgpd', {op: 'fulfill', id: item.id, response, confirm})}>{deletion ? 'Excluir definitivamente' : 'Marcar como atendido'}</button>
        <button type="button" className="adm-btn is-ghost" disabled={busy || response.trim().length < 10} onClick={() => void run('/api/admin/lgpd', {op: 'reject', id: item.id, response})}>Recusar com justificativa</button>
      </div>
    </div>}
    <Feedback msg={msg}/>
  </article>;
}

/* ---------------- Monetização ---------------- */
type App = {id: string; user_id: string; status: string; account_kind: string; holder_age: number | null; artist_age: number | null; payout_target: string | null;
  alvara_number: string | null; guardian_confirmed: boolean; note: string | null; created_at: string; reviewed_at: string | null; person: Person};
type Payout = {id: string; period: string; gross_cents: number; creator_cents: number; apollux_cents: number; status: string; paid_at: string | null; person: Person};
type Money = {applications: App[]; payouts: Payout[]; totals: {gross: number; creator: number; apollux: number}};

function eligibility(app: App): {ok: boolean; text: string} {
  const age = app.account_kind === 'managed_minor' ? app.artist_age : app.holder_age;
  if (age === null) return {ok: false, text: 'Sem data de nascimento'};
  if (age < 13) return {ok: false, text: 'Menor de 13: proibido'};
  if (age < 16) {
    if (!app.alvara_number) return {ok: false, text: '13 a 15: falta alvará'};
    if (app.account_kind !== 'managed_minor' && !app.guardian_confirmed) return {ok: false, text: '13 a 15: sem responsável'};
    return {ok: true, text: '13 a 15: alvará e responsável ok'};
  }
  return {ok: true, text: age < 18 ? '16 e 17: em nome próprio' : 'Maior de idade'};
}

export function MonetizationPanel({data}: {data: Money | null}) {
  const {busy, msg, run} = useAdminAction();
  const [user, setUser] = useState(''), [alvara, setAlvara] = useState('');
  if (data === null) return <Missing/>;
  const {totals} = data;
  return <section className="adm-section" aria-labelledby="mon-h">
    <header className="adm-head">
      <h1 id="mon-h">Monetização</h1>
      <p>Programa 80/20 (Termos 1.9). A aprovação confere de novo no servidor: menores de 13 nunca; 13 a 15 só com responsável vinculado e alvará judicial.</p>
    </header>
    <div className="adm-split" aria-label="Divisão dos repasses">
      <div className="adm-split-bar" aria-hidden="true"><span style={{flexGrow: 80}}>80% criadores</span><span style={{flexGrow: 20}}>20%</span></div>
      <dl>
        <div><dt>Receita bruta</dt><dd>{brl(totals.gross)}</dd></div>
        <div><dt>Criadores</dt><dd>{brl(totals.creator)}</dd></div>
        <div><dt>Apollux</dt><dd>{brl(totals.apollux)}</dd></div>
      </dl>
    </div>
    <details className="adm-card adm-new">
      <summary>Registrar adesão</summary>
      <form className="adm-form" onSubmit={async event => { event.preventDefault(); const result = await run('/api/admin/monetization', {op: 'create', user, alvara}); if (result.ok) { setUser(''); setAlvara(''); } }}>
        <div className="adm-grid2">
          <label className="adm-field"><span>Conta (ID, @usuário ou e-mail)</span><input value={user} onChange={event => setUser(event.target.value)} required/></label>
          <label className="adm-field"><span>Nº do alvará judicial (13 a 15 anos)</span><input value={alvara} onChange={event => setAlvara(event.target.value)} maxLength={60}/></label>
        </div>
        <button type="submit" className="adm-btn" disabled={busy}>Registrar</button>
      </form>
      <Feedback msg={msg}/>
    </details>
    {data.applications.length === 0 ? <Empty>Nenhuma adesão ainda.</Empty> : <div className="adm-stack">{data.applications.map(app => <AppCard key={app.id} app={app}/>)}</div>}

    <header className="adm-head adm-head-sub"><h2>Repasses</h2><p>Valores calculados no banco: o criador recebe 80% do bruto.</p></header>
    {data.payouts.length === 0 ? <Empty>Nenhum repasse registrado.</Empty> : <div className="adm-table-wrap"><table className="adm-table">
      <thead><tr><th scope="col">Criador</th><th scope="col">Mês</th><th scope="col">Bruto</th><th scope="col">80% criador</th><th scope="col">20% Apollux</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
      <tbody>{data.payouts.map(payout => <PayoutRow key={payout.id} payout={payout}/>)}</tbody>
    </table></div>}
  </section>;
}

function AppCard({app}: {app: App}) {
  const {busy, msg, run} = useAdminAction();
  const [note, setNote] = useState('');
  const check = eligibility(app);
  return <article className="adm-card">
    <header>
      <div><h3>{app.person?.name || 'Conta removida'}</h3><p>{app.person?.username ? `@${app.person.username}, ` : ''}{app.account_kind === 'managed_minor' ? 'artista mirim' : app.account_kind === 'business' ? 'empresa' : 'pessoal'}, pedido em {when(app.created_at, false)}</p></div>
      <Tone tone={app.status === 'approved' ? 'lime' : app.status === 'pending' ? 'warn' : 'muted'}>{({pending: 'Pendente', approved: 'Aprovado', rejected: 'Recusado', suspended: 'Suspenso'} as Record<string, string>)[app.status]}</Tone>
    </header>
    <dl className="adm-dl">
      <dt>Elegibilidade</dt><dd><Tone tone={check.ok ? 'lime' : 'danger'}>{check.text}</Tone></dd>
      <dt>Alvará</dt><dd>{app.alvara_number || '—'}</dd>
      <dt>Recebe</dt><dd>{app.payout_target === 'guardian_or_court' ? 'Conta do alvará ou do responsável' : app.payout_target === 'self' ? 'Conta própria' : '—'}</dd>
      {app.note && <><dt>Nota</dt><dd>{app.note}</dd></>}
    </dl>
    {(app.status === 'pending' || app.status === 'approved') && <div className="adm-form">
      <label className="adm-field"><span>Nota ao criador</span><input value={note} onChange={event => setNote(event.target.value)} maxLength={1000}/></label>
      <div className="adm-row">
        {app.status === 'pending' && <button type="button" className="adm-btn" disabled={busy || !check.ok} onClick={() => void run('/api/admin/monetization', {op: 'decide', id: app.id, decision: 'approved', note})}>Aprovar</button>}
        {app.status === 'pending' && <button type="button" className="adm-btn is-ghost" disabled={busy || note.trim().length < 5} onClick={() => void run('/api/admin/monetization', {op: 'decide', id: app.id, decision: 'rejected', note})}>Reprovar</button>}
        {app.status === 'approved' && <button type="button" className="adm-btn is-ghost is-danger" disabled={busy || note.trim().length < 5} onClick={() => void run('/api/admin/monetization', {op: 'decide', id: app.id, decision: 'suspended', note})}>Suspender monetização</button>}
      </div>
    </div>}
    <Feedback msg={msg}/>
  </article>;
}

function PayoutRow({payout}: {payout: Payout}) {
  const {busy, msg, run} = useAdminAction();
  const [holding, setHolding] = useState(false), [reason, setReason] = useState('');
  if (holding) return <tr><td colSpan={7}>
    <form className="adm-row" onSubmit={event => { event.preventDefault(); void run('/api/admin/monetization', {op: 'payout', id: payout.id, status: 'held', reason}).then(result => result.ok && setHolding(false)); }}>
      <input className="adm-input" value={reason} onChange={event => setReason(event.target.value)} placeholder="Motivo da retenção (o criador é avisado)" aria-label="Motivo da retenção" required minLength={5}/>
      <button type="submit" className="adm-btn is-sm is-danger" disabled={busy || reason.trim().length < 5}>Reter repasse</button>
      <button type="button" className="adm-btn is-sm is-ghost" onClick={() => setHolding(false)}>Cancelar</button>
    </form>
    <Feedback msg={msg}/>
  </td></tr>;
  return <tr>
    <td>{payout.person?.name || '—'}</td>
    <td>{payout.period.slice(0, 7).split('-').reverse().join('/')}</td>
    <td>{brl(Number(payout.gross_cents))}</td><td>{brl(Number(payout.creator_cents))}</td><td>{brl(Number(payout.apollux_cents))}</td>
    <td><Tone tone={payout.status === 'paid' ? 'lime' : payout.status === 'held' ? 'danger' : 'muted'}>{({scheduled: 'Agendado', paid: `Pago ${when(payout.paid_at, false)}`, held: 'Retido'} as Record<string, string>)[payout.status]}</Tone>{msg && !msg.ok && <small className="adm-sub">{msg.text}</small>}</td>
    <td>{payout.status === 'scheduled' && <div className="adm-row">
      <button type="button" className="adm-btn is-sm" disabled={busy} onClick={() => void run('/api/admin/monetization', {op: 'payout', id: payout.id, status: 'paid'})}>Pago</button>
      <button type="button" className="adm-btn is-sm is-ghost" disabled={busy} onClick={() => setHolding(true)}>Reter</button>
    </div>}</td>
  </tr>;
}

/* ---------------- ANPD ---------------- */
type Incident = {id: string; title: string; description: string; severity: string; data_categories: string[]; affected_count: number | null; affects_minors: boolean;
  detected_at: string; anpd_deadline: string; anpd_notified_at: string | null; anpd_protocol: string | null; holders_notified_at: string | null; measures: string | null; status: string};
const CATEGORIES = ['E-mail', 'Nome', 'Data de nascimento', 'Senha (hash)', 'IP', 'Mensagens', 'Imagens', 'Dados de responsável', 'Dados financeiros'];

export function IncidentsPanel({items}: {items: Incident[] | null}) {
  const {busy, msg, run} = useAdminAction();
  const [form, setForm] = useState({title: '', description: '', severity: 'medium', detectedAt: '', affectedCount: '', affectsMinors: false, dataCategories: [] as string[]});
  if (items === null) return <Missing/>;
  const preview = businessDeadline(form.detectedAt ? new Date(form.detectedAt) : new Date());
  return <section className="adm-section" aria-labelledby="anpd-h">
    <header className="adm-head">
      <h1 id="anpd-h">Incidentes ANPD</h1>
      <p>Incidente com risco ou dano relevante: comunicar a ANPD e os titulares em até 3 dias úteis da ciência (LGPD art. 48; Res. CD/ANPD 15/2024).</p>
    </header>
    <details className="adm-card adm-new" open={items.length === 0}>
      <summary>Registrar incidente</summary>
      <form className="adm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await run('/api/admin/incidents', {op: 'create', ...form, detectedAt: iso(form.detectedAt), affectedCount: form.affectedCount ? Number(form.affectedCount) : null});
        if (result.ok) setForm({title: '', description: '', severity: 'medium', detectedAt: '', affectedCount: '', affectsMinors: false, dataCategories: []});
      }}>
        <div className="adm-grid2">
          <label className="adm-field"><span>Título</span><input value={form.title} onChange={event => setForm({...form, title: event.target.value})} required maxLength={160}/></label>
          <label className="adm-field"><span>Gravidade</span><select value={form.severity} onChange={event => setForm({...form, severity: event.target.value})}>{Object.entries(SEVERITY_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="adm-field"><span>Ciência do incidente</span><input type="datetime-local" value={form.detectedAt} onChange={event => setForm({...form, detectedAt: event.target.value})}/></label>
          <label className="adm-field"><span>Titulares afetados (estimativa)</span><input type="number" min={0} value={form.affectedCount} onChange={event => setForm({...form, affectedCount: event.target.value})}/></label>
        </div>
        <label className="adm-field"><span>O que aconteceu</span><textarea rows={3} value={form.description} onChange={event => setForm({...form, description: event.target.value})} required/></label>
        <fieldset className="adm-fieldset"><legend>Dados envolvidos</legend>
          {CATEGORIES.map(category => <label key={category} className="adm-check"><input type="checkbox" checked={form.dataCategories.includes(category)} onChange={event => setForm({...form, dataCategories: event.target.checked ? [...form.dataCategories, category] : form.dataCategories.filter(item => item !== category)})}/>{category}</label>)}
        </fieldset>
        <label className="adm-check"><input type="checkbox" checked={form.affectsMinors} onChange={event => setForm({...form, affectsMinors: event.target.checked})}/>Afeta crianças ou adolescentes</label>
        <p className="adm-hint">Prazo para comunicar: {preview.toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}.</p>
        <button type="submit" className="adm-btn" disabled={busy}>Registrar e iniciar contagem</button>
      </form>
      <Feedback msg={msg}/>
    </details>
    {items.length > 0 && <div className="adm-stack">{items.map(item => <IncidentCard key={item.id} item={item}/>)}</div>}
  </section>;
}

function IncidentCard({item}: {item: Incident}) {
  const {busy, msg, run} = useAdminAction();
  const [protocol, setProtocol] = useState(''), [measures, setMeasures] = useState('');
  const total = Math.max(1, Date.parse(item.anpd_deadline) - Date.parse(item.detected_at));
  const notified = Boolean(item.anpd_notified_at);
  return <article className={`adm-card adm-incident sev-${item.severity}`}>
    <header>
      <div><h3>{item.title}</h3><p>Gravidade {SEVERITY_LABEL[item.severity].toLowerCase()}, ciência em {when(item.detected_at)}</p></div>
      {item.status === 'closed' ? <Tone tone="muted">Encerrado</Tone> : <div className="adm-clock"><Countdown dueAt={item.anpd_deadline} totalMs={total} done={notified}/><small>até {when(item.anpd_deadline)}</small></div>}
    </header>
    {item.status !== 'closed' && <DueBar dueAt={item.anpd_deadline} startAt={item.detected_at} done={notified}/>}
    <p>{item.description}</p>
    <dl className="adm-dl">
      <dt>Dados</dt><dd>{item.data_categories.length ? item.data_categories.join(', ') : '—'}</dd>
      <dt>Afetados</dt><dd>{item.affected_count ?? '—'}{item.affects_minors && <> <Tone tone="danger">inclui menores</Tone></>}</dd>
      <dt>ANPD</dt><dd>{notified ? `Comunicada em ${when(item.anpd_notified_at)}${item.anpd_protocol ? `, protocolo ${item.anpd_protocol}` : ''}` : 'Não comunicada'}</dd>
      <dt>Titulares</dt><dd>{item.holders_notified_at ? `Avisados em ${when(item.holders_notified_at)}` : 'Não avisados'}</dd>
      {item.measures && <><dt>Medidas</dt><dd>{item.measures}</dd></>}
    </dl>
    {item.status !== 'closed' && <div className="adm-form">
      {!notified && <div className="adm-row">
        <input className="adm-input" value={protocol} onChange={event => setProtocol(event.target.value)} placeholder="Nº do protocolo na ANPD" aria-label="Número do protocolo na ANPD"/>
        <button type="button" className="adm-btn" disabled={busy} onClick={() => void run('/api/admin/incidents', {op: 'notify_anpd', id: item.id, protocol})}>Registrar comunicação à ANPD</button>
      </div>}
      {!item.holders_notified_at && <button type="button" className="adm-btn is-ghost adm-inline" disabled={busy} onClick={() => void run('/api/admin/incidents', {op: 'notify_holders', id: item.id})}>Titulares avisados</button>}
      <label className="adm-field"><span>Medidas tomadas</span><textarea rows={2} value={measures} onChange={event => setMeasures(event.target.value)}/></label>
      <button type="button" className="adm-btn is-ghost adm-inline" disabled={busy || measures.trim().length < 3} onClick={() => void run('/api/admin/incidents', {op: 'close', id: item.id, measures})}>Encerrar incidente</button>
    </div>}
    <Feedback msg={msg}/>
  </article>;
}
