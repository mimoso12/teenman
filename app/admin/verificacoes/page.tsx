import {notFound} from 'next/navigation';
import {verificationAdmin} from '../../../lib/email-verification';
import {serverSupabase} from '../../../lib/supabase-server';
import {ageFrom} from '../../../lib/age-policy';
import {isAdmin, VERIFY_BUCKET} from '../../../lib/verification';
import ReviewActions from './review-actions';

export const metadata = {title: 'Verificações | Apollux', robots: {index: false}};
export const dynamic = 'force-dynamic';

type Row = {id: string; user_id: string; purpose: string; method: string; files: string[]; declared_birth_date: string | null; created_at: string};
const methodLabel: Record<string, string> = {document: 'Documento com foto', selfie: 'Selfie', account_documents: 'Documentos da conta'};

/** Fila de revisão humana (só e-mails em APOLLUX_ADMIN_EMAILS). Links das imagens expiram em 5 minutos. */
export default async function Page() {
  const client = await serverSupabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!isAdmin(user)) notFound();
  const admin = verificationAdmin();
  if (!admin) return <p>Servidor não configurado.</p>;
  const {data} = await admin.from('verifications').select('id,user_id,purpose,method,files,declared_birth_date,created_at').eq('status', 'pending').order('created_at').limit(30);
  const rows = (data || []) as Row[];
  const items = await Promise.all(rows.map(async row => {
    const signed = row.files.length ? (await admin.storage.from(VERIFY_BUCKET).createSignedUrls(row.files, 300)).data || [] : [];
    const owner = (await admin.auth.admin.getUserById(row.user_id)).data.user;
    return {row, urls: signed.map(item => item.signedUrl).filter(Boolean) as string[], owner};
  }));

  return <div className="legal-page">
    <header className="legal-top"><span className="legal-brand">Apollux</span><span className="legal-kicker" style={{margin: 0}}>Equipe · verificações</span></header>
    <div className="admin-wrap">
      <h1>Verificações pendentes ({items.length})</h1>
      <p className="flow-muted">Decida e as imagens são apagadas na hora. &quot;Idade não confere&quot; bane a conta e bloqueia recadastro pelo mesmo IP e e-mail por 6 meses: use só com certeza.</p>
      {items.length === 0 && <p>Nada na fila.</p>}
      {items.map(({row, urls, owner}) => {
        const meta = owner?.app_metadata || {}, profile = owner?.user_metadata || {};
        const age = ageFrom(row.declared_birth_date);
        const child = meta.child_artist as {name?: string; birth_date?: string; alvara?: string} | undefined;
        const company = meta.company as {name?: string; cnpj?: string} | undefined;
        return <article key={row.id} className="admin-card">
          <header>
            <strong>{String(profile.display_name || profile.full_name || owner?.email || 'Conta removida')}</strong>
            <span>@{String(profile.username || '')} · {owner?.email}</span>
          </header>
          <dl>
            <dt>Pedido</dt><dd>{row.purpose === 'account' ? 'Liberação de conta' : 'Idade'} · {methodLabel[row.method]}</dd>
            <dt>Nascimento declarado</dt><dd>{row.declared_birth_date ? `${row.declared_birth_date.split('-').reverse().join('/')} (${age} anos)` : '—'}</dd>
            <dt>Tipo de conta</dt><dd>{String(meta.account_kind || 'personal')}</dd>
            {company && <><dt>Empresa</dt><dd>{company.name} · CNPJ {company.cnpj}</dd></>}
            {child && <><dt>Artista mirim</dt><dd>{child.name} · {child.birth_date?.split('-').reverse().join('/')} ({ageFrom(child.birth_date)} anos) · alvará {child.alvara || 'não informado'}</dd></>}
            <dt>Enviado</dt><dd>{new Date(row.created_at).toLocaleString('pt-BR')}</dd>
          </dl>
          <div className="admin-images">{urls.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={url} alt={`Imagem ${index + 1} enviada para verificação`}/></a>)}</div>
          <ReviewActions id={row.id} purpose={row.purpose}/>
        </article>;
      })}
    </div>
  </div>;
}
