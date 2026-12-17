import {noStore as headers, readJson, sameOrigin, verificationAdmin} from '../../../../lib/email-verification';
import {deleteAccount, linkByToken} from '../../../../lib/guardian';
import {TERMS_VERSION} from '../../../../lib/terms-consent';

export const runtime = 'nodejs';
const fail = (status: number, message: string) => Response.json({ok: false, message}, {status, headers});

/**
 * Decisão do responsável legal, pelo link pessoal enviado por e-mail:
 * confirm → libera a conta e registra o vínculo; deny/revoke → encerra a conta do adolescente.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'Origem não permitida.');
  const admin = verificationAdmin();
  if (!admin) return fail(503, 'O servidor de contas não está configurado.');
  const body = await readJson(request, 2048);
  const link = await linkByToken(admin, body?.token);
  if (!link || !['pending', 'confirmed'].includes(link.status)) return fail(404, 'Este link não é mais válido. Se precisar de ajuda, escreva para contato@apollux.com.br.');
  const action = body?.action;

  if (action === 'confirm') {
    if (link.status !== 'pending') return fail(409, 'Este vínculo já foi autorizado.');
    if (body?.declaration !== true || body?.acceptedTerms !== TERMS_VERSION) return fail(400, 'Confirme que é o responsável legal, maior de 18 anos, e que leu os Termos.');
    const {data} = await admin.auth.admin.getUserById(link.minor_id);
    if (!data.user) return fail(404, 'A conta não existe mais.');
    const now = new Date().toISOString();
    const linked = await admin.from('guardian_links').update({
      status: 'confirmed', confirmed_at: now, terms_version: TERMS_VERSION,
      confirmed_ip: (request.headers.get('x-forwarded-for') || '').split(',')[0].trim().slice(0, 64) || null,
      confirmed_user_agent: (request.headers.get('user-agent') || '').slice(0, 300) || null,
    }).eq('id', link.id).eq('status', 'pending');
    if (linked.error) return fail(502, 'Não foi possível registrar a autorização. Tente de novo.');
    const updated = await admin.auth.admin.updateUserById(link.minor_id, {app_metadata: {...data.user.app_metadata, guardian_status: 'confirmed', guardian_linked_at: now}});
    if (updated.error) return fail(502, 'Não foi possível liberar a conta agora. Tente de novo.');
    return Response.json({ok: true, status: 'confirmed'}, {headers});
  }

  if (action === 'deny' || action === 'revoke') {
    // Sem a autorização do responsável não há base para manter a conta nem os dados dela.
    try { await deleteAccount(admin, link.minor_id); }
    catch (error) { console.error('[responsável] falha ao encerrar conta', error); return fail(502, 'Não foi possível encerrar a conta agora. Tente de novo.'); }
    return Response.json({ok: true, status: 'deleted'}, {headers});
  }
  return fail(400, 'Ação inválida.');
}
