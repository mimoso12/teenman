'use client';
import {useState} from 'react';

export default function ReviewActions({id, purpose}: {id: string; purpose: string}) {
  const [busy, setBusy] = useState(false), [done, setDone] = useState(''), [note, setNote] = useState(''), [confirmBan, setConfirmBan] = useState(false);
  async function decide(decision: 'approve' | 'reject' | 'mismatch') {
    setBusy(true);
    const response = await fetch('/api/admin/verification', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({id, decision, note})}).catch(() => null);
    const result = await response?.json().catch(() => ({})) as {ok?: boolean; message?: string} | undefined;
    setBusy(false);
    setDone(result?.ok ? (decision === 'approve' ? 'Aprovado.' : decision === 'reject' ? 'Recusado (pode reenviar).' : 'Conta banida e recadastro bloqueado.') : result?.message || 'Falhou.');
  }
  if (done) return <p className="admin-done" role="status">{done} Imagens apagadas.</p>;
  return <div className="admin-actions">
    <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="Observação interna (opcional)" aria-label="Observação interna"/>
    <button type="button" className="legal-accept-go" disabled={busy} onClick={() => void decide('approve')}>{purpose === 'account' ? 'Aprovar conta' : 'Idade confere'}</button>
    <button type="button" className="legal-decline" disabled={busy} onClick={() => void decide('reject')}>Ilegível / incompleto</button>
    {purpose === 'age' && (confirmBan
      ? <button type="button" className="legal-decline is-danger" disabled={busy} onClick={() => void decide('mismatch')}>Confirmar: idade não confere</button>
      : <button type="button" className="legal-decline is-danger" disabled={busy} onClick={() => setConfirmBan(true)}>Idade não confere</button>)}
  </div>;
}
