'use client';
import {useEffect,useId,useState,type ChangeEvent} from 'react';
import {supabase} from '../../lib/supabase';

type Meta = Record<string, unknown>;
type Method = 'document' | 'selfie';

const accountDocs: Record<string, string[]> = {
  business: ['Cartão CNPJ ou contrato social da empresa', 'Documento oficial com foto de quem vai operar a conta'],
  managed_minor: ['Documento oficial com foto do responsável legal', 'Certidão de nascimento ou documento do artista mirim', 'Alvará judicial da atividade artística (obrigatório até 15 anos)'],
};

/**
 * Comprovação de idade (para o palco das salas ao vivo e quando houver indícios fundados)
 * e documentos de contas de empresa / artista mirim. Revisão humana; imagens apagadas depois.
 */
export default function Verification() {
  const id = useId();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [method, setMethod] = useState<Method>('document');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [sent, setSent] = useState(false);

  useEffect(() => {
    void supabase?.auth.getUser().then(({data}) => { if (!data.user) window.location.replace('/'); else setMeta(data.user.app_metadata || {}); });
  }, []);

  const accountMode = meta && (meta.account_kind === 'business' || meta.account_kind === 'managed_minor') && meta.account_review !== 'approved';
  const status = String(accountMode ? meta?.account_review : meta?.age_verification || '');
  const kind = String(meta?.account_kind || 'personal');

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const list = Array.from(event.target.files || []).slice(0, 3);
    if (list.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) { setMessage('Use imagens JPG, PNG ou WebP de até 5 MB.'); return; }
    setMessage(''); setFiles(list);
  }
  async function submit() {
    if (!files.length || busy) { setMessage('Escolha pelo menos uma imagem.'); return; }
    setBusy(true); setMessage('');
    const form = new FormData();
    form.set('purpose', accountMode ? 'account' : 'age');
    form.set('method', method);
    files.forEach(file => form.append('files', file));
    try {
      const response = await fetch('/api/verification/submit', {method: 'POST', body: form});
      const result = await response.json().catch(() => ({})) as {ok?: boolean; message?: string};
      if (!response.ok || !result.ok) { setMessage(result.message || 'Não foi possível enviar.'); return; }
      setSent(true); setFiles([]);
    } catch { setMessage('Sem conexão. Tente de novo.'); }
    finally { setBusy(false); }
  }
  async function leave() { await supabase?.auth.signOut().catch(() => undefined); window.location.replace('/'); }

  const pending = sent || status === 'pending';
  return <div className="legal-page">
    <header className="legal-top"><a href={accountMode ? '/' : '/rooms'} className="legal-brand">Apollux</a>{accountMode ? <button type="button" className="legal-jump" onClick={() => void leave()}>Sair</button> : <a className="legal-jump" href="/rooms">Voltar às salas</a>}</header>
    <div className="flow-wrap">
      <section className="flow-card flow-form" aria-labelledby={id + '-title'} aria-busy={!meta}>
        <p className="legal-kicker">{accountMode ? (kind === 'business' ? 'Conta empresarial' : 'Conta de artista mirim') : 'Verificação de idade'}</p>
        <h1 id={id + '-title'}>{pending ? 'Recebido. Agora é com a gente.' : status === 'approved' ? 'Idade comprovada.' : accountMode ? 'Envie os documentos da conta' : 'Comprove sua idade'}</h1>

        {pending ? <p>Uma pessoa da equipe vai analisar o envio. Assim que terminar, as imagens são apagadas e guardamos só o resultado. {accountMode ? 'Sua conta é liberada quando a análise for aprovada.' : 'O palco ao vivo libera quando a idade for aprovada.'}</p>
        : status === 'approved' ? <><p>Tudo certo, o palco das salas ao vivo está liberado.</p><a className="legal-accept-go flow-link" href="/rooms">Ir para as salas</a></>
        : status === 'mismatch' ? <p>A idade comprovada não confere com a informada no cadastro. Se você acha que houve um engano, escreva para <a href="mailto:contato@apollux.com.br">contato@apollux.com.br</a>.</p>
        : <>
          {status === 'rejected' && <p className="age-note is-blocked" role="status">Não conseguimos validar o último envio (imagem ilegível ou incompleta). Tente de novo.</p>}
          {accountMode ? <>
            <p>Contas de {kind === 'business' ? 'empresa' : 'artista mirim'} só são liberadas depois que confirmamos quem opera a conta{kind === 'managed_minor' ? ' e a autorização judicial da atividade artística (ECA, art. 149)' : ''}. Envie fotos legíveis de:</p>
            <ul className="flow-list">{(accountDocs[kind] || []).map(item => <li key={item}>{item}</li>)}</ul>
          </> : <>
            <p>Para entrar no palco das salas ao vivo, onde há conversa por voz com outras pessoas, pedimos que você comprove a idade informada no cadastro (ECA Digital, art. 24, § 3º). Escolha como:</p>
            <div className="verify-methods" role="radiogroup" aria-label="Forma de verificação">
              <button type="button" role="radio" aria-checked={method === 'document'} className="verify-method" onClick={() => setMethod('document')}><strong>Documento com foto</strong><span>RG, CNH, passaporte ou carteira de identidade. Mostre a data de nascimento.</span></button>
              <button type="button" role="radio" aria-checked={method === 'selfie'} className="verify-method" onClick={() => setMethod('selfie')}><strong>Selfie</strong><span>Uma pessoa da equipe estima a faixa de idade. Não usamos reconhecimento facial automático.</span></button>
            </div>
            <p className="flow-muted">{method === 'selfie' ? 'A selfie é um dado biométrico, considerado sensível pela LGPD (art. 11). Se preferir, use o documento.' : 'Pode cobrir o número do documento e o nome dos pais: só precisamos da foto, do nome e da data de nascimento.'} Se a idade não conferir com a informada, a conta é banida (veja os Termos, item 1.5).</p>
          </>}
          <label className="verify-drop" htmlFor={id + '-files'}>
            <input id={id + '-files'} type="file" accept="image/jpeg,image/png,image/webp" multiple={Boolean(accountMode) || method === 'document'} capture={method === 'selfie' && !accountMode ? 'user' : undefined} onChange={pick} disabled={busy}/>
            <strong>{files.length ? `${files.length} ${files.length === 1 ? 'imagem escolhida' : 'imagens escolhidas'}` : method === 'selfie' && !accountMode ? 'Tirar ou escolher selfie' : 'Escolher imagens'}</strong>
            <span>JPG, PNG ou WebP, até 5 MB cada, no máximo 3.</span>
          </label>
          <div className="flow-actions"><button type="button" className="legal-accept-go" onClick={() => void submit()} disabled={busy || !files.length}>{busy ? 'Enviando…' : 'Enviar para análise'}</button></div>
        </>}
        {message && <p className="flow-message" role="alert">{message}</p>}
        <p className="flow-muted">Como tratamos esses dados: <a href="/termos#verificacao" target="_blank" rel="noreferrer">Termos, item 1.5</a> e <a href="/termos#bases" target="_blank" rel="noreferrer">Privacidade, item 2.3</a>.</p>
      </section>
    </div>
  </div>;
}
