/**
 * Captura erros de servidor do painel /admin e de /api/admin/* com a mensagem real, ligada ao digest.
 * O error.tsx do admin usa esse digest para mostrar a causa exata à equipe autenticada.
 */
export async function onRequestError(error: unknown, request: {path: string; method: string}, context: {routeType: string}) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const {captureAdminError, isAdminPath} = await import('./lib/admin/error-store');
  if (!isAdminPath(request.path)) return;
  await captureAdminError(error, request.path, context.routeType);
}
