import {randomUUID} from 'node:crypto';
import {noStore as headers, sameOrigin, verificationAdmin} from '../../../../lib/email-verification';
import {serverSupabase} from '../../../../lib/supabase-server';
import {allowedTypes, clientIp, hmac, maxBytes, VERIFY_BUCKET} from '../../../../lib/verification';

export const runtime = 'nodejs';
const fail = (status: number, message: string) => Response.json({ok: false, message}, {status, headers});
const extension = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'} as Record<string, string>;

/**
 * Recebe as imagens da verificação (documento, selfie ou documentos da conta) e guarda
 * num bucket privado até a revisão humana. Uma verificação pendente por vez.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'Origem não permitida.');
  const client = await serverSupabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!user) return fail(401, 'Entre na sua conta para enviar a verificação.');
  const admin = verificationAdmin();
  if (!admin) return fail(503, 'A verificação não está configurada no servidor.');
  const form = await request.formData().catch(() => null);
  if (!form) return fail(400, 'Envio inválido.');
  const purpose = form.get('purpose') === 'account' ? 'account' : 'age';
  const method = purpose === 'account' ? 'account_documents' : form.get('method') === 'selfie' ? 'selfie' : 'document';
  const files = form.getAll('files').filter((item): item is File => item instanceof File && item.size > 0);
  if (!files.length || files.length > 3) return fail(400, 'Envie de 1 a 3 imagens.');
  if (files.some(file => !allowedTypes.includes(file.type) || file.size > maxBytes)) return fail(400, 'Use imagens JPG, PNG ou WebP de até 5 MB.');
  if (purpose === 'account' && !['business', 'managed_minor'].includes(String(user.app_metadata?.account_kind))) return fail(400, 'Sua conta não precisa dessa verificação.');

  const pending = await admin.from('verifications').select('id').eq('user_id', user.id).eq('status', 'pending').limit(1);
  if (pending.data?.length) return fail(409, 'Você já tem uma verificação em análise. Aguarde a resposta.');

  const id = randomUUID(), paths: string[] = [];
  try {
    for (const file of files) {
      const path = `${user.id}/${id}/${randomUUID()}.${extension[file.type]}`;
      const upload = await admin.storage.from(VERIFY_BUCKET).upload(path, file, {contentType: file.type, upsert: false});
      if (upload.error) throw new Error(upload.error.message);
      paths.push(path);
    }
    const ip = clientIp(request);
    const inserted = await admin.from('verifications').insert({id, user_id: user.id, purpose, method, files: paths, declared_birth_date: user.app_metadata?.birth_date || null, ip_hash: ip ? hmac(ip) : null});
    if (inserted.error) throw new Error(inserted.error.message);
    await admin.auth.admin.updateUserById(user.id, {app_metadata: {...user.app_metadata, [purpose === 'account' ? 'account_review' : 'age_verification']: 'pending'}});
    return Response.json({ok: true}, {headers});
  } catch (error) {
    console.error('[verificação] falha no envio', error);
    if (paths.length) await admin.storage.from(VERIFY_BUCKET).remove(paths);
    return fail(502, 'Não foi possível enviar agora. Tente de novo.');
  }
}
