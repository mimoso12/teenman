import type {User} from '@supabase/supabase-js';
import {Resend} from 'resend';

const contact = 'contato@apollux.com.br';
const escapeHtml = (name: string) => name.replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]!);

export async function sendWelcomeEmail(user: User) {
  const apiKey = process.env.RESEND_API_KEY;
  const age = Date.now() - Date.parse(user.created_at);
  if (!apiKey || !user.email || !user.email_confirmed_at || !(age >= 0 && age < 86400000)) {
    return {ok: true, skipped: true};
  }

  const resend = new Resend(apiKey);
  const name = typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name.trim() : '';
  const firstName = (name || user.email.split('@')[0]).split(/\s+/)[0];
  const message = {from: `Apollux <${contact}>`, replyTo: contact, to: [user.email]};
  const options = {idempotencyKey: `apollux-welcome/${user.id}`};
  let {error} = await resend.emails.send({
    ...message,
    template: {id: process.env.RESEND_WELCOME_TEMPLATE_ID || 'boas-vindas', variables: {FIRST_NAME: firstName}},
  }, options);

  if (error && /template/i.test(error.message) && /draft|not published|unpublished|not found|does not exist/i.test(error.message)) {
    ({error} = await resend.emails.send({
      ...message,
      subject: 'Boas-vindas ao Apollux',
      html: `<h1>Olá, ${escapeHtml(firstName)}!</h1><p>Boas-vindas ao Apollux. Seu espaço para conversar, ouvir e descobrir.</p>`,
    }, options));
  }
  if (error) throw new Error('Resend recusou o envio de boas-vindas.');
  return {ok: true};
}
