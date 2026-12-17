import {createHash, randomBytes} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Resend} from 'resend';
import {cleanEmail} from './email-verification';
import {TERMS_VERSION} from './terms-consent';

/**
 * Vínculo de adolescentes de 13 a 15 anos a um responsável legal (ECA Digital, art. 24).
 * O responsável recebe por e-mail um link pessoal para autorizar, recusar ou, depois,
 * desvincular e encerrar a conta. O banco guarda só o hash do token.
 */
const contact = 'contato@apollux.com.br';
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export type GuardianInput = {name: string; email: string};
export type GuardianLink = {id: string; minor_id: string; guardian_name: string; guardian_email: string; status: string; sent_at: string; confirmed_at: string | null};

/** Valida nome e e-mail do responsável; o e-mail não pode ser o da própria conta do adolescente. */
export function cleanGuardian(body: Record<string, unknown> | null, minorEmail: string): GuardianInput | string {
  const name = typeof body?.guardianName === 'string' ? body.guardianName.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
  const email = cleanEmail(body?.guardianEmail);
  if (name.length < 3 || !name.includes(' ')) return 'Informe o nome completo do seu responsável.';
  if (!email) return 'O e-mail do responsável não parece válido.';
  if (email === minorEmail.toLowerCase()) return 'O e-mail do responsável precisa ser diferente do seu.';
  return {name, email};
}

/** Cria (ou recria) o vínculo pendente e manda o pedido de autorização ao responsável. */
export async function createGuardianLink(admin: SupabaseClient, origin: string, minor: {id: string; name: string; username: string}, guardian: GuardianInput) {
  const token = randomBytes(32).toString('base64url');
  await admin.from('guardian_links').update({status: 'revoked', revoked_at: new Date().toISOString()}).eq('minor_id', minor.id).in('status', ['pending', 'confirmed']);
  const {error} = await admin.from('guardian_links').insert({minor_id: minor.id, guardian_name: guardian.name, guardian_email: guardian.email, token_hash: hashToken(token), terms_version: TERMS_VERSION});
  if (error) throw new Error(`guardian_link_failed: ${error.message}`);
  await sendGuardianEmail(guardian, minor, `${origin}/responsavel?token=${token}`);
}

export async function linkByToken(admin: SupabaseClient, token: unknown) {
  if (typeof token !== 'string' || token.length < 30 || token.length > 100) return null;
  const {data} = await admin.from('guardian_links').select('id,minor_id,guardian_name,guardian_email,status,sent_at,confirmed_at').eq('token_hash', hashToken(token)).maybeSingle();
  return (data as GuardianLink | null) ?? null;
}

export async function activeLink(admin: SupabaseClient, minorId: string) {
  const {data} = await admin.from('guardian_links').select('id,minor_id,guardian_name,guardian_email,status,sent_at,confirmed_at').eq('minor_id', minorId).in('status', ['pending', 'confirmed']).maybeSingle();
  return (data as GuardianLink | null) ?? null;
}

/** Exclui a conta e as imagens do perfil (perfil, posts e vínculos saem em cascata com auth.users). */
export async function deleteAccount(admin: SupabaseClient, userId: string) {
  const files = await admin.storage.from('profile-media').list(userId, {limit: 1000});
  if (!files.error && files.data?.length) await admin.storage.from('profile-media').remove(files.data.map(file => `${userId}/${file.name}`));
  const result = await admin.auth.admin.deleteUser(userId);
  if (result.error) throw new Error(result.error.message);
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]!);

export async function sendGuardianEmail(guardian: GuardianInput, minor: {name: string; username: string}, url: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('resend_not_configured');
  const who = escapeHtml(minor.name), handle = escapeHtml(minor.username), first = escapeHtml(guardian.name.split(' ')[0]);
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Autorização de conta no Apollux</title></head>
<body style="margin:0;padding:0;background:#000;color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#0C0C0E;border:1px solid #1f1f24;border-radius:28px">
<tr><td style="padding:32px 32px 0"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#D4FF00;vertical-align:middle"></span><span style="margin-left:8px;font-size:20px;font-weight:900;letter-spacing:-1px;vertical-align:middle">apollux</span></td></tr>
<tr><td style="padding:24px 32px 0"><h1 style="margin:0;font-size:24px;line-height:1.2;letter-spacing:-.5px">Olá, ${first}. ${who} quer criar uma conta no Apollux.</h1>
<p style="margin:14px 0 0;color:#a9a7b2;font-size:15px;line-height:1.6">${who} (@${handle}) informou ter menos de 16 anos e indicou você como responsável legal. Pela Lei nº 15.211/2025 (ECA Digital), a conta só é liberada depois que você autoriza e fica vinculada a você.</p>
<p style="margin:14px 0 0;color:#a9a7b2;font-size:15px;line-height:1.6">No link abaixo você lê os Termos e a Política de Privacidade, autoriza ou recusa. Depois, pelo mesmo link, pode desvincular e encerrar a conta quando quiser.</p></td></tr>
<tr><td style="padding:26px 32px"><a href="${url}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#D4FF00;color:#0a0d00;font-weight:800;text-decoration:none">Revisar e decidir</a></td></tr>
<tr><td style="padding:0 32px 32px;color:#77757f;font-size:13px;line-height:1.6">Guarde este e-mail: o link é pessoal e é por ele que você gerencia o vínculo. Se você não é responsável por ${who} ou não reconhece esse pedido, toque em "Recusar" no link. A conta é excluída.</td></tr>
</table><p style="margin:20px 0 0;color:#4a4a52;font-size:11px">Apollux · ${contact}</p></td></tr></table></body></html>`;
  const {error} = await new Resend(apiKey).emails.send({
    from: `Apollux <${contact}>`, replyTo: contact, to: [guardian.email],
    subject: `${minor.name} pediu sua autorização para usar o Apollux`,
    html,
    text: `${minor.name} (@${minor.username}) informou ter menos de 16 anos e indicou você como responsável legal no Apollux. Pela Lei 15.211/2025 (ECA Digital), a conta só é liberada com sua autorização. Revise e decida: ${url}`,
  });
  if (error) throw new Error(`resend_failed: ${error.message}`);
}
