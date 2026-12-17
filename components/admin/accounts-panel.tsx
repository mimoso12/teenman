'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {Download, Search, X} from 'lucide-react';
import type {AccountDetail, AccountRow} from '../../lib/admin/data';
import {AGE_BANDS, KIND_LABEL, ROLE_LABEL, STATUS_LABEL, type AccountKindFilter, type AccountStatus, type AgeBand} from '../../lib/admin/rules';
import {TERMS_VERSION} from '../../lib/terms-consent';
import {callAdmin, Feedback, Tone, useAdminAction, when} from './admin-ui';

const STATUS_TONE: Record<AccountStatus, 'lime' | 'warn' | 'danger' | 'muted'> = {active: 'lime', guardian: 'warn', review: 'warn', suspended: 'danger', banned: 'danger'};
const PAGE = 60;

export default function AccountsPanel({rows, initialId}: {rows: AccountRow[]; initialId?: string}) {
  const [q, setQ] = useState(''), [band, setBand] = useState<AgeBand | ''>(''), [status, setStatus] = useState<AccountStatus | ''>(''), [kind, setKind] = useState<AccountKindFilter | ''>('');
  const [limit, setLimit] = useState(PAGE), [open, setOpen] = useState<string | null>(initialId || null);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase().replace(/^@/, '');
    return rows.filter(row => (!band || row.band === band) && (!status || row.status === status) && (!kind || row.kind === kind)
      && (!term || row.name.toLowerCase().includes(term) || row.username.toLowerCase().includes(term) || row.email.toLowerCase().includes(term) || row.id.startsWith(term)));
  }, [rows, q, band, status, kind]);

  return <section className="adm-section" aria-labelledby="contas-h">
    <header className="adm-head">
      <h1 id="contas-h">Contas</h1>
      <p>{rows.length.toLocaleString('pt-BR')} contas. Abra uma linha para ver o Raio-X completo e agir.</p>
    </header>
    <div className="adm-filters" role="search">
      <label className="adm-search"><Search size={16} aria-hidden="true"/><span className="sr-only">Buscar conta</span>
        <input value={q} onChange={event => { setQ(event.target.value); setLimit(PAGE); }} placeholder="Nome, @usuário, e-mail ou ID" autoComplete="off"/></label>
      <Select label="Faixa etária" value={band} onChange={value => setBand(value as AgeBand | '')} options={AGE_BANDS}/>
      <Select label="Status" value={status} onChange={value => setStatus(value as AccountStatus | '')} options={STATUS_LABEL}/>
      <Select label="Tipo" value={kind} onChange={value => setKind(value as AccountKindFilter | '')} options={KIND_LABEL}/>
    </div>
    <p className="adm-count" aria-live="polite">{filtered.length.toLocaleString('pt-BR')} resultado{filtered.length === 1 ? '' : 's'}</p>
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead><tr><th scope="col">Conta</th><th scope="col">E-mail</th><th scope="col">Idade</th><th scope="col">Tipo</th><th scope="col">Status</th><th scope="col">Criada</th></tr></thead>
        <tbody>
          {filtered.slice(0, limit).map(row => <tr key={row.id}>
            <td><button type="button" className="adm-person" onClick={() => setOpen(row.id)}>
              <Avatar src={row.avatar} name={row.name}/><span><strong>{row.name}</strong><small>{row.username ? `@${row.username}` : row.id.slice(0, 8)}</small></span>
            </button></td>
            <td className="adm-mono-cell">{row.email}</td>
            <td>{row.age ?? '—'}<small className="adm-sub">{AGE_BANDS[row.band]}</small></td>
            <td>{KIND_LABEL[row.kind]}{row.role !== 'member' && <small className="adm-sub">{ROLE_LABEL[row.role]}</small>}</td>
            <td><Tone tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Tone></td>
            <td>{when(row.created_at, false)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
    {filtered.length > limit && <button type="button" className="adm-btn is-ghost adm-more" onClick={() => setLimit(limit + PAGE)}>Mostrar mais {Math.min(PAGE, filtered.length - limit)}</button>}
    <AccountDrawer id={open} onClose={() => setOpen(null)}/>
  </section>;
}

function Select({label, value, onChange, options}: {label: string; value: string; onChange: (value: string) => void; options: Record<string, string>}) {
  return <label className="adm-select"><span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">Todos</option>
      {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

export function Avatar({src, name}: {src: string | null; name: string}) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="adm-avatar" src={src} alt="" loading="lazy"/> : <span className="adm-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}

/* ---------------- Raio-X ---------------- */
type Op = 'verify_age' | 'warn' | 'suspend_7' | 'suspend_30' | 'lift_suspension' | 'ban' | 'unban' | 'role' | 'resend_guardian' | 'close_by_guardian';
const OPS: {id: Op; label: string; danger?: boolean; show?: (a: AccountDetail) => boolean}[] = [
  {id: 'verify_age', label: 'Verificar idade', show: a => !a.age_verified},
  {id: 'warn', label: 'Aplicar aviso (90 dias)'},
  {id: 'suspend_7', label: 'Suspender 7 dias', show: a => a.status !== 'suspended' && !a.is_banned},
  {id: 'suspend_30', label: 'Suspender 30 dias + monetização', show: a => a.status !== 'suspended' && !a.is_banned},
  {id: 'lift_suspension', label: 'Encerrar suspensão', show: a => a.status === 'suspended'},
  {id: 'ban', label: 'Banir (gravíssima)', danger: true, show: a => !a.is_banned},
  {id: 'unban', label: 'Revogar banimento', show: a => a.is_banned},
  {id: 'resend_guardian', label: 'Reenviar link ao responsável', show: a => a.age_group === 'teen_linked'},
  {id: 'close_by_guardian', label: 'Encerrar a pedido dos pais', danger: true, show: a => a.age_group === 'teen_linked'},
  {id: 'role', label: 'Alterar cargo'},
];
const ACTION_LABEL: Record<string, string> = {
  warning: 'Aviso', suspension: 'Suspensão', ban: 'Banimento', unban: 'Banimento revogado', lift_suspension: 'Suspensão encerrada', content_removed: 'Conteúdo removido',
  evidence_preserved: 'Prova preservada', report_dismissed: 'Denúncia arquivada', bad_faith: 'Denúncia de má-fé', age_verified: 'Idade verificada', role_changed: 'Cargo alterado',
  room_ended: 'Sala encerrada', reversal: 'Medida revertida', account_closed: 'Conta encerrada',
};

export function AccountDrawer({id, onClose}: {id: string | null; onClose: () => void}) {
  const reduce = useReducedMotion();
  const [data, setData] = useState<AccountDetail | null>(null), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setData(null); setError('');
    // callAdmin nunca lança: qualquer falha da rota vira a mensagem técnica exata dentro da gaveta.
    void callAdmin(`/api/admin/accounts/${id}`).then(result => {
      if (!alive) return;
      if (result.ok && result.account) setData(result.account as AccountDetail);
      else setError(result.message || 'Não foi possível abrir a conta.');
    });
    return () => { alive = false; };
  }, [id, reload]);
  useEffect(() => {
    if (!id) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [id, onClose]);

  return <AnimatePresence>
    {id && <motion.div key="scrim" className="adm-scrim" onClick={onClose} initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} transition={{duration: reduce ? 0 : 0.2}}/>}
    {id && <motion.div key="drawer" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Raio-X da conta" className="adm-drawer"
      initial={reduce ? {opacity: 0} : {x: '100%'}} animate={reduce ? {opacity: 1} : {x: 0}} exit={reduce ? {opacity: 0} : {x: '100%'}} transition={{type: 'spring', stiffness: 380, damping: 40}}>
      <button type="button" className="adm-close" onClick={onClose} aria-label="Fechar Raio-X"><X size={20}/></button>
      {error && <p className="adm-feedback is-err" role="alert">{error}</p>}
      {!data && !error && <div className="adm-skeleton" aria-busy="true"><span/><span/><span/></div>}
      {data && <XRay account={data} onChanged={closed => closed ? onClose() : setReload(value => value + 1)}/>}
    </motion.div>}
  </AnimatePresence>;
}

function XRay({account: a, onChanged}: {account: AccountDetail; onChanged: (closed: boolean) => void}) {
  const termsCurrent = a.terms_version === TERMS_VERSION;
  const guardian = a.guardian_links[0] as {guardian_name: string; guardian_email: string; status: string; sent_at: string; confirmed_at: string | null} | undefined;
  return <div className="adm-xray">
    <header className="adm-xray-head">
      <Avatar src={a.avatar} name={a.name}/>
      <div>
        <h2>{a.name}</h2>
        <p>{a.username ? `@${a.username}` : 'Sem @'}</p>
      </div>
      <Tone tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Tone>
    </header>
    {a.bio && <p className="adm-bio">{a.bio}</p>}

    <XSection title="Identidade e acesso">
      <Fact k="ID">{a.id}</Fact>
      <Fact k="E-mail">{a.email} {a.email_confirmed_at ? <Tone tone="lime">verificado</Tone> : <Tone tone="warn">não verificado</Tone>}</Fact>
      <Fact k="Login">{a.identities.length ? a.identities.map(identity => identity.provider).join(', ') : a.provider}</Fact>
      <Fact k="Criada">{when(a.created_at)}</Fact>
      <Fact k="Último acesso">{when(a.last_sign_in_at)}</Fact>
      <Fact k="Tipo">{KIND_LABEL[a.kind]}{a.role !== 'member' ? `, cargo ${ROLE_LABEL[a.role]}` : ''}</Fact>
      {a.company ? <Fact k="Empresa">{String((a.company as {name?: string}).name)} (CNPJ {String((a.company as {cnpj?: string}).cnpj)})</Fact> : null}
      {a.child_artist ? <Fact k="Artista mirim">{String((a.child_artist as {name?: string}).name)}, nascido em {String((a.child_artist as {birth_date?: string}).birth_date || '').split('-').reverse().join('/')}, alvará {String((a.child_artist as {alvara?: string}).alvara || 'não informado')}</Fact> : null}
    </XSection>

    <XSection title="Idade">
      <Fact k="Nascimento">{a.birth_date ? `${a.birth_date.split('-').reverse().join('/')} (${a.age} anos)` : 'Não informado'}</Fact>
      <Fact k="Faixa">{AGE_BANDS[a.band]}</Fact>
      <Fact k="Verificação">{a.age_verified ? <>Verificada em {when(a.age_verified_at)}</> : a.age_verification ? `Status: ${a.age_verification}` : 'Não verificada'}</Fact>
      {a.age_results.length > 0 && <ul className="adm-mini">{(a.age_results as {id: string; result: string; method: string; reviewed_at: string}[]).map(row => <li key={row.id}>{when(row.reviewed_at)}: {row.result} ({row.method}). Arquivo apagado.</li>)}</ul>}
    </XSection>

    <XSection title="Aceite dos Termos">
      <Fact k="Versão">{a.terms_version || 'Sem registro'} {a.terms_version && (termsCurrent ? <Tone tone="lime">vigente</Tone> : <Tone tone="warn">desatualizada</Tone>)}</Fact>
      <Fact k="Aceito em">{when(a.terms_accepted_at)}</Fact>
    </XSection>

    {a.age_group === 'teen_linked' && <XSection title="Responsável legal">
      {guardian ? <>
        <Fact k="Nome">{guardian.guardian_name}</Fact>
        <Fact k="E-mail">{guardian.guardian_email}</Fact>
        <Fact k="Vínculo">{guardian.status === 'confirmed' ? <Tone tone="lime">confirmado em {when(guardian.confirmed_at)}</Tone> : <Tone tone="warn">{guardian.status}, enviado em {when(guardian.sent_at)}</Tone>}</Fact>
      </> : <p className="adm-muted">Nenhum responsável cadastrado.</p>}
    </XSection>}

    <XSection title={`Histórico de medidas (${a.actions.length})`}>
      {a.actions.length ? <ol className="adm-timeline">
        {a.actions.map(action => <li key={action.id}>
          <span className="adm-timeline-when">{when(action.created_at)}</span>
          <strong>{ACTION_LABEL[action.action] || action.action}</strong>
          <span>{action.reason}</span>
          <small>por {action.actor}{action.expires_at ? `, até ${when(action.expires_at, false)}` : ''}{action.monetization_cut ? ', monetização cortada' : ''}</small>
        </li>)}
      </ol> : <p className="adm-muted">Nenhuma medida aplicada.</p>}
      <Fact k="Denúncias recebidas">{a.reports_against.length}</Fact>
      <Fact k="Denúncias feitas">{a.reports_made}</Fact>
    </XSection>

    <XSection title="Últimos posts">
      {a.posts.length ? <ul className="adm-posts">{(a.posts as {id: string; content: string; created_at: string}[]).map(post => <li key={post.id}><p>{post.content}</p><small>{when(post.created_at)}</small></li>)}</ul> : <p className="adm-muted">Nenhum post.</p>}
    </XSection>

    <AccountActions account={a} onChanged={onChanged}/>
  </div>;
}

function XSection({title, children}: {title: string; children: React.ReactNode}) {
  return <section className="adm-xsec"><h3>{title}</h3><div>{children}</div></section>;
}
function Fact({k, children}: {k: string; children: React.ReactNode}) {
  return <div className="adm-fact"><span>{k}</span><span>{children}</span></div>;
}

function AccountActions({account, onChanged}: {account: AccountDetail; onChanged: (closed: boolean) => void}) {
  const {busy, msg, run} = useAdminAction();
  const available = OPS.filter(op => !op.show || op.show(account));
  const [op, setOp] = useState<Op | ''>(''), [reason, setReason] = useState(''), [role, setRole] = useState(account.role), [confirm, setConfirm] = useState('');
  const current = OPS.find(item => item.id === op);
  const needsWord = op === 'close_by_guardian' ? 'ENCERRAR' : null;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!op) return;
    const result = await run(`/api/admin/accounts/${account.id}`, {op, reason, role, confirm});
    if (result.ok) { setReason(''); setConfirm(''); setOp(''); onChanged(Boolean(result.closed)); }
  }
  return <section className="adm-xsec adm-actions-box">
    <h3>Ação administrativa</h3>
    <div className="adm-chips" role="radiogroup" aria-label="Escolha a ação">
      {available.map(item => <button key={item.id} type="button" role="radio" aria-checked={op === item.id} className={`adm-chip${op === item.id ? ' is-on' : ''}${item.danger ? ' is-danger' : ''}`} onClick={() => setOp(item.id)}>{item.label}</button>)}
      <a className="adm-chip" href={`/api/admin/accounts/${account.id}/export`} download><Download size={14} aria-hidden="true"/>Exportar JSON LGPD</a>
    </div>
    {op && <form onSubmit={submit} className="adm-form">
      {op === 'role' && <label className="adm-field"><span>Novo cargo</span>
        <select value={role} onChange={event => setRole(event.target.value)}>{Object.entries(ROLE_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
      <label className="adm-field"><span>Motivo e regra aplicada</span>
        <textarea value={reason} onChange={event => setReason(event.target.value)} rows={3} maxLength={2000} required minLength={3} placeholder="Ex.: assédio em comentários, Regras 3.4. O usuário recebe esse texto."/></label>
      {needsWord && <label className="adm-field"><span>Digite {needsWord} para confirmar</span><input value={confirm} onChange={event => setConfirm(event.target.value)} autoComplete="off"/></label>}
      <button type="submit" className={`adm-btn${current?.danger ? ' is-danger' : ''}`} disabled={busy || reason.trim().length < 3 || (needsWord !== null && confirm !== needsWord)}>
        {busy ? 'Aplicando…' : current?.label}
      </button>
    </form>}
    <Feedback msg={msg}/>
  </section>;
}
