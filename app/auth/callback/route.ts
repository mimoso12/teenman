import { NextResponse, type NextRequest } from 'next/server';
import { serverSupabase } from '../../../lib/supabase-server';
import { after } from 'next/server';
import { sendWelcomeEmail } from '../../../lib/welcome-email';
import { ensureOAuthProfile } from '../../../lib/oauth-profile';
import { accessGate } from '../../../lib/age-policy';

/** Volta do Google (OAuth/PKCE) e de links de e-mail: troca o código pela sessão, completa o perfil e segue para o feed. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get('code');
  const oauth = params.get('error') || params.get('error_code');
  if (!code && oauth) return NextResponse.redirect(new URL(`/?auth_error=${params.get('error') === 'access_denied' ? 'oauth_cancelled' : 'oauth'}`, request.url));
  const client = await serverSupabase();
  if (code && client) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      if (user) {
        try { await ensureOAuthProfile(client, user); } catch { /* Perfil incompleto se ajusta em Editar perfil; não bloqueia a entrada. */ }
        after(async () => { try { await sendWelcomeEmail(user); } catch { /* Email delivery does not block confirmation. */ } });
      }
      // Conta nova pelo login social: data de nascimento, aceite dos Termos e, se preciso, responsável antes do feed.
      const gate = accessGate(user);
      if (gate) return NextResponse.redirect(new URL(gate === 'complete' ? '/cadastro/completar' : '/responsavel/aguardando', request.url));
      // Conectar uma conta social em Configurações volta para lá; qualquer outro destino é ignorado.
      const next = params.get('next') || '';
      return NextResponse.redirect(new URL(/^\/settings(\?tab=[a-z]+)?$/.test(next) ? next : '/feed', request.url));
    }
  }
  return NextResponse.redirect(new URL('/?auth_error=confirmation', request.url));
}
