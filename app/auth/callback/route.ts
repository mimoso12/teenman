import { NextResponse, type NextRequest } from 'next/server';
import { serverSupabase } from '../../../lib/supabase-server';
import { after } from 'next/server';
import { sendWelcomeEmail } from '../../../lib/welcome-email';
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const client = await serverSupabase();
  if (code && client) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      if (user) after(async () => { try { await sendWelcomeEmail(user); } catch { /* Email delivery does not block confirmation. */ } });
      return NextResponse.redirect(new URL('/feed', request.url));
    }
  }
  return NextResponse.redirect(new URL('/?auth_error=confirmation', request.url));
}
