'use client';
import {useState} from 'react';
import {ShieldCheck} from 'lucide-react';
import type {TeenAccount, VerificationItem} from '../../lib/admin/data';
import {AccountDrawer} from './accounts-panel';
import {Empty, Feedback, Tone, useAdminAction, when} from './admin-ui';

const METHOD: Record<string, string> = {document: 'Documento com foto', selfie: 'Selfie', account_documents: 'Documentos da conta'};
const KIND: Record<string, string> = {personal: 'Pessoal', business: 'Empresa', managed_minor: 'Artista mirim'};

export default function VerificationPanel({items, teens}: {items: VerificationItem[]; teens: TeenAccount[]}) {
  const [open, setOpen] = useState<string | null>(null);
  return <section className="adm-section" aria-labelledby="verif-h">
    <header className="adm-head">
      <h1 id="verif-h">Verificações</h1>
      <p>Idade para o palco ao vivo, Conta Empresa e Artista Mirim (Termos 1.3 a 1.5). Os links das imagens expiram em 2 minutos e o arquivo é apagado do Storage no instante da decisão.</p>
    </header>
    {items.length === 0 ? <Empty>Fila vazia. Novos envios aparecem aqui.</Empty> : <div className="adm-stack">
      {items.map(item => <VerificationCard key={item.id} item={item}/>)}
    </div>}

    <header className="adm-head adm-head-sub">
      <h2>Contas de 13 a 15 anos</h2>
      <p>Só funcionam com o vínculo do responsável confirmado (ECA Digital art. 24). Reenvie o link de aceite ou encerre a conta a pedido dos pais pelo Raio-X.</p>
    </header>
    {teens.length === 0 ? <Empty>Nenhuma conta nessa faixa.</Empty> : <div className="adm-table-wrap"><table className="adm-table">
      <thead><tr><th scope="col">Adolescente</th><th scope="col">Idade</th><th scope="col">Responsável</th><th scope="col">Vínculo</th><th scope="col"><span className="sr-only">Abrir</span></th></tr></thead>
      <tbody>{teens.map(teen => <tr key={teen.id}>
        <td><strong>{teen.name}</strong><small className="adm-sub">{teen.username ? `@${teen.username}` : teen.id.slice(0, 8)}</small></td>
        <td>{teen.age ?? '—'}</td>
        <td>{teen.guardian_name || '—'}<small className="adm-sub">{teen.guardian_email || ''}</small></td>
        <td>{teen.guardian_status === 'confirmed' ? <Tone tone="lime">Confirmado {when(teen.confirmed_at, false)}</Tone> : <Tone tone="warn">Pendente desde {when(teen.sent_at, false)}</Tone>}</td>
        <td><button type="button" className="adm-btn is-ghost is-sm" onClick={() => setOpen(teen.id)}>Raio-X</button></td>
      </tr>)}</tbody>
    </table></div>}
    <AccountDrawer id={open} onClose={() => setOpen(null)}/>
  </section>;
}

function VerificationCard({item}: {item: VerificationItem}) {
  const {busy, msg, run} = useAdminAction();
  const [note, setNote] = useState(''), [confirmBan, setConfirmBan] = useState(false), [zoom, setZoom] = useState<string | null>(null);
  const decided = msg?.ok;
  const title = item.purpose === 'account' ? `Liberação de ${KIND[item.account_kind] || 'conta'}` : 'Idade para o palco ao vivo';
  return <article className="adm-card adm-verif">
    <header>
      <div><h3>{item.name}</h3><p>{item.username ? `@${item.username}` : ''} {item.email}</p></div>
      <Tone tone="warn">{title}</Tone>
    </header>
    <div className="adm-verif-body">
      <div className="adm-vault" aria-label="Imagens enviadas (link temporário)">
        {decided ? <p className="adm-purged"><ShieldCheck size={18} aria-hidden="true"/>Arquivos apagados do Storage.</p>
          : item.urls.length ? item.urls.map((url, index) => <button key={url} type="button" className="adm-vault-img" onClick={() => setZoom(zoom === url ? null : url)} aria-label={`Ampliar imagem ${index + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Imagem ${index + 1} enviada para verificação`} referrerPolicy="no-referrer" draggable={false} onContextMenu={event => event.preventDefault()}/>
          </button>) : <p className="adm-muted">Sem imagens (já apagadas ou link expirado: recarregue a página).</p>}
      </div>
      <dl className="adm-dl">
        <dt>Método</dt><dd>{METHOD[item.method] || item.method}</dd>
        <dt>Nascimento declarado</dt><dd>{item.declared_birth_date ? `${item.declared_birth_date.split('-').reverse().join('/')} (${item.declared_age} anos)` : '—'}</dd>
        {item.company && <><dt>Empresa</dt><dd>{item.company.name}, CNPJ {item.company.cnpj}</dd></>}
        {item.child && <><dt>Artista mirim</dt><dd>{item.child.name}, {item.child.birth_date?.split('-').reverse().join('/')}</dd>
          <dt>Alvará judicial</dt><dd>{item.child.alvara ? item.child.alvara : <Tone tone="danger">não informado</Tone>}</dd></>}
        <dt>Enviado</dt><dd>{when(item.created_at)}</dd>
      </dl>
    </div>
    {zoom && !decided && <div className="adm-zoom">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={zoom} alt="Imagem ampliada" referrerPolicy="no-referrer" onClick={() => setZoom(null)}/></div>}
    {!decided && <div className="adm-verif-actions">
      <label className="adm-field"><span>Observação interna</span><input value={note} onChange={event => setNote(event.target.value)} maxLength={500} placeholder="Opcional"/></label>
      <div className="adm-row">
        <button type="button" className="adm-btn" disabled={busy} onClick={() => void run('/api/admin/verification', {id: item.id, decision: 'approve', note})}>{item.purpose === 'account' ? 'Aprovar conta' : 'Aprovar: idade confere'}</button>
        <button type="button" className="adm-btn is-ghost" disabled={busy} onClick={() => void run('/api/admin/verification', {id: item.id, decision: 'reject', note})}>Reprovar: ilegível ou incompleto</button>
        {item.purpose === 'age' && (confirmBan
          ? <button type="button" className="adm-btn is-danger" disabled={busy} onClick={() => void run('/api/admin/verification', {id: item.id, decision: 'mismatch', note})}>Confirmar fraude: banir</button>
          : <button type="button" className="adm-btn is-ghost is-danger" disabled={busy} onClick={() => setConfirmBan(true)}>Idade não confere</button>)}
      </div>
    </div>}
    <Feedback msg={msg}/>
  </article>;
}
