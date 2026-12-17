import {verificationAdmin} from '../../lib/email-verification';
import {linkByToken} from '../../lib/guardian';
import {ageFrom} from '../../lib/age-policy';
import GuardianDecision from './guardian-decision';

export const metadata = {title: 'Responsável legal | Apollux', robots: {index: false}};
export const dynamic = 'force-dynamic';

/** Página do responsável legal, aberta pelo link pessoal do e-mail (ECA Digital, art. 24). */
export default async function Page({searchParams}: {searchParams: Promise<{token?: string}>}) {
  const {token} = await searchParams;
  const admin = verificationAdmin();
  const link = admin && token ? await linkByToken(admin, token) : null;
  const minor = admin && link && ['pending', 'confirmed'].includes(link.status) ? (await admin.auth.admin.getUserById(link.minor_id)).data.user : null;
  if (!link || !minor || !token) return <div className="legal-page"><div className="flow-wrap"><section className="flow-card">
    <p className="legal-kicker">Link inválido</p>
    <h1>Esse link não vale mais.</h1>
    <p>Ele pode ter sido substituído por um pedido mais novo, ou a conta já foi encerrada. Se precisar de ajuda, escreva para <a href="mailto:contato@apollux.com.br">contato@apollux.com.br</a>.</p>
  </section></div></div>;
  const meta = minor.user_metadata || {};
  return <GuardianDecision token={token} status={link.status as 'pending' | 'confirmed'} guardianName={link.guardian_name}
    minor={{name: String(meta.display_name || meta.full_name || 'Adolescente'), username: String(meta.username || ''), age: ageFrom(minor.app_metadata?.birth_date), email: minor.email || ''}}
    confirmedAt={link.confirmed_at}/>;
}
