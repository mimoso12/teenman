'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Radio, Users} from 'lucide-react';
import type {LiveRoom, ReportItem} from '../../lib/admin/data';
import {REPORT_DECISIONS, type ReportDecision} from '../../lib/admin/rules';
import {AccountDrawer} from './accounts-panel';
import {Countdown, DueBar, Empty, Feedback, Tone, useAdminAction, when, WINDOW} from './admin-ui';

const TARGET: Record<string, string> = {post: 'Publicação', room: 'Sala', profile: 'Perfil', comment: 'Comentário', message: 'Mensagem'};
const REPORT_STATUS: Record<string, string> = {pending: 'Abertas', actioned: 'Com medida', dismissed: 'Arquivadas', bad_faith: 'Má-fé', all: 'Todas'};

/* ---------------- Denúncias ---------------- */
export function ReportsPanel({items, status}: {items: ReportItem[]; status: string}) {
  const [open, setOpen] = useState<string | null>(null);
  return <section className="adm-section" aria-labelledby="den-h">
    <header className="adm-head">
      <h1 id="den-h">Denúncias</h1>
      <p>Toda denúncia tem autor identificado: não aceitamos denúncias anônimas (ECA Digital arts. 28 e 29). A medida segue a escala proporcional das Regras 3.13.</p>
    </header>
    <nav className="adm-seg" aria-label="Filtrar denúncias">
      {Object.entries(REPORT_STATUS).map(([key, label]) => <Link key={key} href={`/admin?tab=denuncias&status=${key}`} className={status === key ? 'is-on' : ''} aria-current={status === key ? 'true' : undefined}>{label}</Link>)}
    </nav>
    {items.length === 0 ? <Empty>{status === 'pending' ? 'Nenhuma denúncia aberta.' : 'Nada por aqui.'}</Empty> : <div className="adm-stack">
      {items.map(item => <ReportCard key={item.id} item={item} onPerson={setOpen}/>)}
    </div>}
    <AccountDrawer id={open} onClose={() => setOpen(null)}/>
  </section>;
}

function ReportCard({item, onPerson}: {item: ReportItem; onPerson: (id: string) => void}) {
  const {busy, msg, run} = useAdminAction();
  const [decision, setDecision] = useState<ReportDecision | null>(null), [reason, setReason] = useState(''), [sure, setSure] = useState(false);
  const chosen = REPORT_DECISIONS.find(option => option.id === decision);
  const pending = item.status === 'pending';
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!decision) return;
    const result = await run('/api/admin/reports', {id: item.id, decision, reason});
    if (result.ok) { setDecision(null); setReason(''); setSure(false); }
  }
  return <article className="adm-card adm-report">
    <header>
      <div className="adm-report-meta">
        <Tone tone="muted">{TARGET[item.target_type] || item.target_type}</Tone>
        {item.same_target > 1 && <Tone tone="warn">{item.same_target} denúncias neste alvo</Tone>}
        {item.evidence_preserved && <Tone tone="lime">Prova preservada</Tone>}
        {!pending && <Tone tone="muted">{REPORT_STATUS[item.status] || item.status}</Tone>}
      </div>
      <time dateTime={item.created_at}>{when(item.created_at)}</time>
    </header>
    <blockquote className={`adm-quote${item.removed ? ' is-removed' : ''}`}>{item.content ?? (item.target_type === 'profile' ? 'Denúncia de perfil' : 'Conteúdo já removido')}</blockquote>
    <div className="adm-report-people">
      <p><span>Denunciado</span>{item.owner ? <button type="button" className="adm-link" onClick={() => onPerson(item.owner!.id)}>{item.owner.name}{item.owner.username ? ` @${item.owner.username}` : ''}</button> : 'Autor desconhecido'}</p>
      <p><span>Denunciante</span><button type="button" className="adm-link" onClick={() => onPerson(item.reporter.id)}>{item.reporter.name}{item.reporter.username ? ` @${item.reporter.username}` : ''}</button><small>{item.reporter.email}</small></p>
    </div>
    <p className="adm-reason"><span>Motivo informado</span>{item.reason}</p>
    {item.resolution && <p className="adm-reason"><span>Decisão</span>{item.resolution}</p>}
    {(pending || !item.evidence_preserved) && <div className="adm-decisions" role="radiogroup" aria-label="Medida">
      {REPORT_DECISIONS.filter(option => pending || option.id === 'preserve').map(option => <button key={option.id} type="button" role="radio" aria-checked={decision === option.id}
        className={`adm-chip tone-${option.tone}${decision === option.id ? ' is-on' : ''}`} onClick={() => { setDecision(option.id); setSure(false); }}>{option.label}</button>)}
    </div>}
    {chosen && <form className="adm-form" onSubmit={submit}>
      <p className="adm-hint">{chosen.hint}</p>
      <label className="adm-field"><span>Motivo e regra violada</span>
        <textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} maxLength={2000} required placeholder="Ex.: discurso de ódio, Regras 3.3. Vai no aviso ao usuário."/></label>
      {chosen.tone === 'danger' && <label className="adm-check"><input type="checkbox" checked={sure} onChange={event => setSure(event.target.checked)}/>Revisei o conteúdo e a medida é proporcional.</label>}
      <button type="submit" className={`adm-btn${chosen.tone === 'danger' ? ' is-danger' : ''}`} disabled={busy || reason.trim().length < 3 || (chosen.tone === 'danger' && !sure)}>{busy ? 'Aplicando…' : `Aplicar: ${chosen.label}`}</button>
    </form>}
    <Feedback msg={msg}/>
  </article>;
}

/* ---------------- Salas ao vivo ---------------- */
export function RoomsPanel({rooms, liveKit}: {rooms: LiveRoom[]; liveKit: boolean}) {
  const live = rooms.filter(room => room.live);
  return <section className="adm-section" aria-labelledby="salas-h">
    <header className="adm-head">
      <h1 id="salas-h">Salas ao vivo</h1>
      <p>{liveKit ? `${live.length} com chamada ativa agora.` : 'LiveKit não configurado: listando as salas do banco.'} Encerrar derruba a chamada, guarda uma cópia do chat como prova e remove a sala.</p>
    </header>
    {rooms.length === 0 ? <Empty>Nenhuma sala aberta.</Empty> : <div className="adm-room-grid">{rooms.map(room => <RoomCard key={room.id} room={room}/>)}</div>}
  </section>;
}

function RoomCard({room}: {room: LiveRoom}) {
  const {busy, msg, run} = useAdminAction();
  const [ending, setEnding] = useState(false), [reason, setReason] = useState('');
  return <article className={`adm-card adm-room${room.live ? ' is-live' : ''}`}>
    <header>
      {room.live ? <span className="adm-onair"><Radio size={14} aria-hidden="true"/>Ao vivo</span> : <Tone tone="muted">Sem chamada</Tone>}
      {room.participants !== null && <span className="adm-room-count"><Users size={14} aria-hidden="true"/>{room.participants}</span>}
    </header>
    <h3>{room.name}</h3>
    <p className="adm-muted">Host {room.host}, aberta em {when(room.created_at)}</p>
    {ending ? <form className="adm-form" onSubmit={event => { event.preventDefault(); void run('/api/admin/rooms', {roomId: room.id, reason}); }}>
      <label className="adm-field"><span>Motivo</span><input value={reason} onChange={event => setReason(event.target.value)} required minLength={3} maxLength={500} placeholder="Ex.: conteúdo sexual com menores no palco"/></label>
      <div className="adm-row">
        <button type="submit" className="adm-btn is-danger" disabled={busy || reason.trim().length < 3}>{busy ? 'Encerrando…' : 'Encerrar sala agora'}</button>
        <button type="button" className="adm-btn is-ghost" onClick={() => setEnding(false)}>Cancelar</button>
      </div>
    </form> : !msg?.ok && <button type="button" className="adm-btn is-ghost is-danger" onClick={() => setEnding(true)}>Encerrar sala agora</button>}
    <Feedback msg={msg}/>
  </article>;
}

/* ---------------- Contestações ---------------- */
type Appeal = {id: string; user_id: string; status: string; message: string; response: string | null; received_at: string; due_at: string; responded_at: string | null;
  person: {name: string; username: string} | null; sanction: {action: string; reason: string; created_at: string} | null};

export function AppealsPanel({items}: {items: Appeal[] | null}) {
  const {busy, msg, run} = useAdminAction();
  const [form, setForm] = useState({user: '', message: '', receivedAt: ''});
  if (items === null) return <Missing/>;
  const open = items.filter(item => item.status === 'open');
  return <section className="adm-section" aria-labelledby="cont-h">
    <header className="adm-head">
      <h1 id="cont-h">Contestações</h1>
      <p>Resposta humana obrigatória em até 15 dias (ECA Digital art. 30). {open.length} aberta{open.length === 1 ? '' : 's'}.</p>
    </header>
    <details className="adm-card adm-new">
      <summary>Registrar contestação recebida por e-mail</summary>
      <form className="adm-form" onSubmit={async event => { event.preventDefault(); const result = await run('/api/admin/appeals', {op: 'create', ...form, receivedAt: form.receivedAt ? new Date(form.receivedAt).toISOString() : ''}); if (result.ok) setForm({user: '', message: '', receivedAt: ''}); }}>
        <div className="adm-grid2">
          <label className="adm-field"><span>Conta (ID, @usuário ou e-mail)</span><input value={form.user} onChange={event => setForm({...form, user: event.target.value})} required/></label>
          <label className="adm-field"><span>Recebida em</span><input type="datetime-local" value={form.receivedAt} onChange={event => setForm({...form, receivedAt: event.target.value})}/></label>
        </div>
        <label className="adm-field"><span>Texto da contestação</span><textarea rows={3} value={form.message} onChange={event => setForm({...form, message: event.target.value})} required/></label>
        <button type="submit" className="adm-btn" disabled={busy}>Registrar</button>
      </form>
      <Feedback msg={msg}/>
    </details>
    {items.length === 0 ? <Empty>Nenhuma contestação registrada.</Empty> : <div className="adm-stack">{items.map(item => <AppealCard key={item.id} item={item}/>)}</div>}
  </section>;
}

function AppealCard({item}: {item: Appeal}) {
  const {busy, msg, run} = useAdminAction();
  const [response, setResponse] = useState('');
  const done = item.status !== 'open';
  return <article className="adm-card adm-appeal">
    <header>
      <div><h3>{item.person?.name || 'Conta removida'}</h3><p>{item.person?.username ? `@${item.person.username}` : ''} recebida em {when(item.received_at)}</p></div>
      <Countdown dueAt={item.due_at} totalMs={WINDOW.appeal} done={done}/>
    </header>
    <DueBar dueAt={item.due_at} startAt={item.received_at} done={done}/>
    {item.sanction && <p className="adm-reason"><span>Medida contestada</span>{item.sanction.action}: {item.sanction.reason}</p>}
    <blockquote className="adm-quote">{item.message}</blockquote>
    {done ? <p className="adm-reason"><span>{item.status === 'reversed' ? 'Revertida' : 'Mantida'} em {when(item.responded_at)}</span>{item.response}</p>
      : <form className="adm-form" onSubmit={event => event.preventDefault()}>
        <label className="adm-field"><span>Resposta humana ao usuário</span><textarea rows={3} value={response} onChange={event => setResponse(event.target.value)} minLength={10} maxLength={4000} placeholder="Explique a decisão, a regra e o que foi revisto."/></label>
        <div className="adm-row">
          <button type="button" className="adm-btn" disabled={busy || response.trim().length < 10} onClick={() => void run('/api/admin/appeals', {op: 'respond', id: item.id, decision: 'reversed', response})}>Procedente: reverter medida</button>
          <button type="button" className="adm-btn is-ghost" disabled={busy || response.trim().length < 10} onClick={() => void run('/api/admin/appeals', {op: 'respond', id: item.id, decision: 'upheld', response})}>Manter medida</button>
        </div>
      </form>}
    <Feedback msg={msg}/>
  </article>;
}

export function Missing() {
  return <Empty>As tabelas do painel ainda não existem neste banco. Rode <code>supabase/admin-moderation.sql</code> no SQL Editor do Supabase e recarregue.</Empty>;
}
