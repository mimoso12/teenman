import {serverSupabase} from '../../../../lib/supabase-server';
import {sendWelcomeEmail} from '../../../../lib/welcome-email';

export async function POST(request: Request) {
  const headers = {'Cache-Control': 'private, no-store'};
  const text = await request.text();
  if (text.length > 2048) return Response.json({ok: false}, {status: 413, headers});
  let body;
  try {body = JSON.parse(text);} catch {return Response.json({ok: false}, {status: 400, headers});}
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    (body?.name !== undefined && (typeof body.name !== 'string' || body.name.length > 120))) {
    return Response.json({ok: false}, {status: 400, headers});
  }
  if (!process.env.RESEND_API_KEY) return Response.json({ok: true, skipped: true}, {headers});
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return Response.json({ok: false}, {status: 403, headers});
  }
  try {
    const client = await serverSupabase();
    const user = client && (await client.auth.getUser()).data.user;
    if (!user?.email || user.email.toLowerCase() !== email.toLowerCase()) {
      return Response.json({ok: false}, {status: 401, headers});
    }
    return Response.json(await sendWelcomeEmail(user), {headers});
  } catch {
    return Response.json({ok: false}, {status: 502, headers});
  }
}
