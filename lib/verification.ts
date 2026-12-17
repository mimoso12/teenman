import {createHmac} from 'node:crypto';
import type {SupabaseClient, User} from '@supabase/supabase-js';

/**
 * Verificação de idade e de contas (empresa / artista mirim).
 * - Imagens num bucket privado, apagadas assim que a revisão termina (ECA Digital art. 13).
 * - Fraude de idade comprovada: banimento da conta e bloqueio de NOVOS cadastros pelo mesmo
 *   IP e e-mail por 6 meses (só hashes), com contestação pelo contato@ (ECA Digital art. 30).
 */
export const VERIFY_BUCKET = 'verifications';
export const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const maxBytes = 5 * 1024 * 1024;

const secret = () => process.env.EMAIL_CODE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
export const hmac = (value: string) => createHmac('sha256', secret()).update(value.trim().toLowerCase()).digest('hex');

/** Primeiro IP do x-forwarded-for (proxy da hospedagem) ou x-real-ip. */
export function clientIp(request: Request) {
  return (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || '';
}

/** Cadastro bloqueado por fraude de idade recente neste IP ou e-mail? */
export async function signupBlocked(admin: SupabaseClient, request: Request, email: string) {
  const ip = clientIp(request);
  const hashes = [ip && {kind: 'ip', value_hash: hmac(ip)}, email && {kind: 'email', value_hash: hmac(email)}].filter(Boolean) as {kind: string; value_hash: string}[];
  const now = new Date().toISOString();
  for (const item of hashes) {
    const {data} = await admin.from('signup_blocks').select('id').eq('kind', item.kind).eq('value_hash', item.value_hash).gt('expires_at', now).limit(1);
    if (data?.length) return true;
    // Banimento gravíssimo aplicado pelo painel /admin (180 dias).
    const banned = await admin.from('banned_hashes').select('id').eq('kind', item.kind).eq('value_hash', item.value_hash).gt('expires_at', now).limit(1);
    if (banned.data?.length) return true;
  }
  return false;
}
export const blockedSignupMessage = 'Não é possível criar uma conta a partir desta conexão ou e-mail por enquanto, por causa de uma fraude de idade comprovada. Se você acha que é um engano (por exemplo, internet compartilhada), escreva para contato@apollux.com.br.';

export function isAdmin(user: Pick<User, 'email'> | null) {
  const list = (process.env.APOLLUX_ADMIN_EMAILS || '').split(',').map(item => item.trim().toLowerCase()).filter(Boolean);
  return Boolean(user?.email && list.includes(user.email.toLowerCase()));
}

/** Apaga as imagens de uma verificação (chamado em toda decisão). */
export async function purgeFiles(admin: SupabaseClient, id: string, files: string[]) {
  if (files.length) await admin.storage.from(VERIFY_BUCKET).remove(files);
  await admin.from('verifications').update({files: []}).eq('id', id);
}

/** Fraude de idade: bane a conta e bloqueia recadastro por IP e e-mail durante 6 meses. */
export async function sanctionAgeFraud(admin: SupabaseClient, userId: string, ipHash: string | null) {
  const {data} = await admin.auth.admin.getUserById(userId);
  const user = data.user;
  await admin.from('profiles').update({is_banned: true}).eq('id', userId);
  if (user) await admin.auth.admin.updateUserById(userId, {app_metadata: {...user.app_metadata, banned: 'age_fraud', banned_at: new Date().toISOString(), age_verification: 'mismatch'}, ban_duration: '4380h'});
  const rows = [ipHash && {kind: 'ip', value_hash: ipHash}, user?.email && {kind: 'email', value_hash: hmac(user.email)}].filter(Boolean) as {kind: string; value_hash: string}[];
  if (rows.length) await admin.from('signup_blocks').insert(rows);
}
