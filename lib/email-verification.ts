import {createHmac, randomInt} from 'node:crypto';
import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {Resend} from 'resend';

const contact = 'contato@apollux.com.br';
export const codePattern = /^\d{6}$/;
export {emailPattern} from './email-check';
import {emailPattern} from './email-check';
export const noStore = {'Cache-Control': 'private, no-store'};

export function verificationAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}}) : null;
}
export function verificationConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);
}

/** Código numérico uniforme de 6 dígitos vindo do CSPRNG do Node. */
export function generateCode() { return randomInt(0, 1_000_000).toString().padStart(6, '0'); }

/** O banco guarda só um HMAC do código, amarrado ao e-mail: vazar a tabela não revela códigos. */
export function hashCode(email: string, code: string) {
  const secret = process.env.EMAIL_CODE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return createHmac('sha256', secret).update(`${email.toLowerCase()}:${code}`).digest('hex');
}

/** Lê um corpo JSON pequeno; null se for grande demais ou inválido. */
export async function readJson(request: Request, limit = 2048): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > limit) return null;
  try { const body = JSON.parse(text); return body && typeof body === 'object' ? body : null; } catch { return null; }
}
export const sameOrigin = (request: Request) => request.headers.get('origin') === new URL(request.url).origin;
export function cleanEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && emailPattern.test(email) ? email : '';
}

/** Grava um código novo e envia. Retorna os segundos de espera se ainda não pode reenviar. */
export async function issueCode(admin: SupabaseClient, email: string, userId: string, name: string) {
  const code = generateCode();
  const {data, error} = await admin.rpc('apollux_store_email_code', {target_email: email, target_user: userId, new_hash: hashCode(email, code)});
  if (error) throw new Error(`verification_store_failed: ${error.message}`);
  const wait = Number(data) || 0;
  if (wait > 0) return {sent: false as const, retryAfter: wait};
  await sendCodeEmail(email, code, name);
  return {sent: true as const, retryAfter: 60};
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]!);

export function verificationEmailHtml(code: string, name: string) {
  const first = escapeHtml((name.trim() || 'você').split(/\s+/)[0]);
  const digits = code.split('').map(digit =>
    `<td style="padding:0 4px"><div style="width:44px;height:56px;line-height:56px;border-radius:14px;background:#141417;border:1px solid #2a2a30;color:#D4FF00;font-size:28px;font-weight:800;text-align:center;font-family:'SFMono-Regular',Menlo,Consolas,monospace">${digit}</div></td>`).join('');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Seu código Apollux</title></head>
<body style="margin:0;padding:0;background:#000000;color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">Seu código é ${code}. Ele vale por 15 minutos.</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0C0C0E;border:1px solid #1f1f24;border-radius:28px">
<tr><td style="padding:32px 32px 0"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#D4FF00;vertical-align:middle"></span>
<span style="margin-left:8px;font-size:20px;font-weight:900;letter-spacing:-1px;vertical-align:middle;color:#fafafa">apollux</span></td></tr>
<tr><td style="padding:28px 32px 0"><h1 style="margin:0;font-size:28px;line-height:1.1;letter-spacing:-1px;color:#fafafa">Fala, ${first}. Esse é seu código.</h1>
<p style="margin:12px 0 0;color:#a9a7b2;font-size:15px;line-height:1.55">Digita ele no Apollux para confirmar seu e-mail e liberar sua conta.</p></td></tr>
<tr><td align="center" style="padding:28px 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
<tr><td style="padding:0 32px"><div style="height:1px;background:#1f1f24"></div></td></tr>
<tr><td style="padding:20px 32px 32px;color:#77757f;font-size:13px;line-height:1.6">O código vale por <strong style="color:#D4FF00">15 minutos</strong>. Se não foi você que criou essa conta, é só ignorar este e-mail.</td></tr>
</table>
<p style="margin:20px 0 0;color:#4a4a52;font-size:11px">Apollux · ${contact}</p>
</td></tr></table></body></html>`;
}

export async function sendCodeEmail(email: string, code: string, name: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('resend_not_configured');
  const {error} = await new Resend(apiKey).emails.send({
    from: `Apollux <${contact}>`, replyTo: contact, to: [email],
    subject: `${code} é seu código do Apollux`,
    html: verificationEmailHtml(code, name),
    text: `Seu código do Apollux é ${code}. Ele vale por 15 minutos. Se não foi você, ignore este e-mail.`,
  });
  if (error) throw new Error(`resend_failed: ${error.message}`);
}
