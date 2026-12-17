import { NextResponse, type NextRequest } from 'next/server';
import { serverSupabase } from '../../../lib/supabase-server';
import { after } from 'next/server';
import { sendWelcomeEmail } from '../../../lib/welcome-email';
import { ensureOAuthProfile } from '../../../lib/oauth-profile';
import { TERMS_COOKIE, TERMS_VERSION, termsMetadata } from '../../../lib/terms-consent';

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
        // Cadastro social: o aceite dos Termos feito no modal chega por cookie e fica registrado na conta.
        if (request.cookies.get(TERMS_COOKIE)?.value === TERMS_VERSION && user.user_metadata?.terms_version !== TERMS_VERSION) {
          try { await client.auth.updateUser({ data: termsMetadata() }); } catch { /* Não bloqueia a entrada. */ }
        }
        after(async () => { try { await sendWelcomeEmail(user); } catch { /* Email delivery does not block confirmation. */ } });
      }
      // Conta nova pelo login social sem aceite registrado (veio do card de login, não do cadastro): aceite obrigatório antes do feed.
      const fresh = user?.created_at && Date.now() - new Date(user.created_at).getTime() < 10 * 60 * 1000;
      const consented = user?.user_metadata?.terms_version || request.cookies.get(TERMS_COOKIE)?.value === TERMS_VERSION;
      if (user && fresh && !consented) return NextResponse.redirect(new URL('/termos/aceitar', request.url));
      // Conectar uma conta social em Configurações volta para lá; qualquer outro destino é ignorado.
      const next = params.get('next') || '';
      const response = NextResponse.redirect(new URL(/^\/settings(\?tab=[a-z]+)?$/.test(next) ? next : '/feed', request.url));
      response.cookies.delete(TERMS_COOKIE);
      return response;
    }
  }
  return NextResponse.redirect(new URL('/?auth_error=confirmation', request.url));
}
