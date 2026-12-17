import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { accessGate, gatePath } from './lib/age-policy';
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response = NextResponse.next({ request });
  response.headers.set('Cache-Control', 'private, no-store');
  const protectedRoute = request.nextUrl.pathname.startsWith('/feed') || request.nextUrl.pathname === '/profile' || request.nextUrl.pathname === '/music' || request.nextUrl.pathname === '/games' || ['/books','/sports','/explore','/notifications','/rooms'].includes(request.nextUrl.pathname) || request.nextUrl.pathname.startsWith('/admin');
  if (!url || !key) return protectedRoute ? NextResponse.redirect(new URL('/', request.url)) : response;
  const client = createServerClient(url, key, { cookies: {
    getAll: () => request.cookies.getAll(),
    setAll(values, headers) {
      values.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      response.headers.set('Cache-Control', 'private, no-store');
    },
  } });
  const { data, error } = await client.auth.getUser();
  const user = error ? null : data.user;
  // Cadastro incompleto (sem data de nascimento/aceite) ou adolescente sem responsável autorizado não entra no app.
  const page = !request.nextUrl.pathname.startsWith('/api/') && request.nextUrl.pathname !== '/auth/callback';
  const gate = page ? accessGate(user) : null;
  const destination = gatePath(gate)
    ?? (protectedRoute && !user ? '/' : request.nextUrl.pathname === '/' && user ? '/feed' : null);
  if (destination) {
    const redirect = NextResponse.redirect(new URL(destination, request.url));
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    for (const header of ['cache-control', 'expires', 'pragma']) {
      const value = response.headers.get(header);
      if (value) redirect.headers.set(header, value);
    }
    return redirect;
  }
  return response;
}
export const config = { matcher: ['/', '/feed/:path*', '/profile/:path*', '/music', '/games', '/books', '/sports', '/explore', '/notifications', '/rooms', '/api/spotify/:path*', '/auth/callback', '/settings/:path*', '/sports/:path*', '/rooms/:path*', '/admin/:path*'] };
