import {findAdminError} from '../../../../lib/admin/error-store';
import {adminHandler, done} from '../../../../lib/admin/server';

export const runtime = 'nodejs';

/**
 * Mensagem técnica exata de um erro do /admin, pelo digest que o error.tsx recebe.
 * Só equipe autenticada (adminHandler): para os demais a resposta é 401/403, sem detalhes.
 */
export const GET = adminHandler(async request => {
  const digest = new URL(request.url).searchParams.get('digest');
  const errors = await findAdminError(digest && /^[\w-]{1,64}$/.test(digest) ? digest : null);
  return done({errors});
});
