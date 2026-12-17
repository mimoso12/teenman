import {readJson} from '../../../../../lib/email-verification';
import {activeLink, createGuardianLink, deleteAccount} from '../../../../../lib/guardian';
import {accountDetail} from '../../../../../lib/admin/data';
import {adminRoute, audit, done, fail} from '../../../../../lib/admin/server';
import {ban, liftSuspension, recordAction, suspend, unban, warn} from '../../../../../lib/admin/enforcement';
import {cleanText, ROLE_LABEL, uuidPattern} from '../../../../../lib/admin/rules';

export const runtime = 'nodejs';

/** Raio-X da conta. Cada abertura fica registrada (acesso a dados pessoais, LGPD art. 37). */
export async function GET(request: Request, {params}: RouteContext<'/api/admin/accounts/[id]'>) {
  const guard = await adminRoute(request, false);
  if (!guard.ok) return guard.response;
  const {id} = await params;
  if (!uuidPattern.test(id)) return fail(400, 'ID inválido.');
  const detail = await accountDetail(guard.admin, id);
  if (!detail) return fail(404, 'Conta não encontrada.');
  await audit(guard.admin, guard.staff, guard.ctx, {category: 'security_access', action: 'account.inspected', targetUserId: id});
  return done({account: detail});
}

type Op = 'verify_age' | 'warn' | 'suspend_7' | 'suspend_30' | 'lift_suspension' | 'ban' | 'unban' | 'role' | 'resend_guardian' | 'close_by_guardian';

export async function POST(request: Request, {params}: RouteContext<'/api/admin/accounts/[id]'>) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard, who = {admin, staff, ctx};
  const {id} = await params;
  if (!uuidPattern.test(id)) return fail(400, 'ID inválido.');
  const body = await readJson(request, 4096);
  const op = body?.op as Op;
  const reason = cleanText(body?.reason, 2000);
  if (reason.length < 3) return fail(400, 'Escreva o motivo (aparece na trilha de auditoria e no aviso ao usuário).');
  const user = (await admin.auth.admin.getUserById(id)).data.user;
  if (!user) return fail(404, 'Conta não encontrada.');
  if (id === staff.id && ['ban', 'suspend_7', 'suspend_30', 'role', 'close_by_guardian'].includes(op)) return fail(400, 'Você não pode aplicar essa ação na sua própria conta.');

  try {
    switch (op) {
      case 'verify_age': {
        const now = new Date().toISOString();
        await admin.auth.admin.updateUserById(id, {app_metadata: {...user.app_metadata, age_verification: 'approved', age_verified_at: now}});
        await admin.from('profiles').update({age_verified: true, age_verified_at: now}).eq('id', id);
        await admin.from('age_verifications').insert({user_id: id, purpose: 'age', method: 'manual', age_verified: true, result: 'approved', reviewed_by: staff.id, reviewed_at: now, note: reason.slice(0, 500)});
        await recordAction(who, {target_user_id: id, action: 'age_verified', reason, rule_ref: 'Termos 1.5'});
        await audit(admin, staff, ctx, {category: 'accounts_legal', action: 'age.verified_manually', reason, targetUserId: id});
        return done({message: 'Idade marcada como verificada.'});
      }
      case 'warn': {
        const result = await warn(who, id, reason, null);
        return done({message: result.escalated ? `Aviso registrado. ${result.warnings} avisos ativos: suspensão de 7 dias aplicada.` : `Aviso registrado (${result.warnings} ativo(s) em 90 dias).`});
      }
      case 'suspend_7': await suspend(who, id, 7, false, reason, null); return done({message: 'Suspensa por 7 dias.'});
      case 'suspend_30': await suspend(who, id, 30, true, reason, null); return done({message: 'Suspensa por 30 dias, sem monetização no período.'});
      case 'lift_suspension': await liftSuspension(who, id, reason); return done({message: 'Suspensão encerrada.'});
      case 'ban': await ban(who, id, reason, null); return done({message: 'Conta banida. Recadastro bloqueado por 180 dias.'});
      case 'unban': await unban(who, id, reason); return done({message: 'Banimento revogado.'});
      case 'role': {
        const role = String(body?.role);
        if (!(role in ROLE_LABEL)) return fail(400, 'Cargo inválido.');
        if (staff.role !== 'admin') return fail(403, 'Só a administração altera cargos.');
        const {error} = await admin.from('profiles').update({staff_role: role, is_admin: role !== 'member'}).eq('id', id);
        if (error) return fail(500, 'Rode supabase/admin-moderation.sql para habilitar cargos.');
        await recordAction(who, {target_user_id: id, action: 'role_changed', reason: `${reason} (novo cargo: ${ROLE_LABEL[role]})`});
        await audit(admin, staff, ctx, {category: 'security_access', action: 'role.changed', reason, targetUserId: id, metadata: {role}});
        return done({message: `Cargo alterado para ${ROLE_LABEL[role]}.`});
      }
      case 'resend_guardian': {
        if (user.app_metadata?.age_group !== 'teen_linked') return fail(400, 'A conta não é de 13 a 15 anos.');
        const link = await activeLink(admin, id);
        if (!link) return fail(400, 'Não há responsável cadastrado para reenviar.');
        const meta = user.user_metadata || {};
        await createGuardianLink(admin, new URL(request.url).origin, {id, name: String(meta.display_name || meta.full_name || 'Seu filho ou filha'), username: String(meta.username || 'apollux')}, {name: link.guardian_name, email: link.guardian_email});
        await audit(admin, staff, ctx, {category: 'accounts_legal', action: 'guardian.link_resent', reason, targetUserId: id});
        return done({message: 'Novo link de aceite enviado ao responsável.'});
      }
      case 'close_by_guardian': {
        if (body?.confirm !== 'ENCERRAR') return fail(400, 'Digite ENCERRAR para confirmar.');
        await admin.from('guardian_links').update({status: 'revoked', revoked_at: new Date().toISOString()}).eq('minor_id', id).in('status', ['pending', 'confirmed']);
        await recordAction(who, {target_user_id: id, action: 'account_closed', reason, rule_ref: 'ECA Digital art. 24; Termos 1.3'});
        await audit(admin, staff, ctx, {category: 'accounts_legal', action: 'account.closed_by_guardian', reason, targetUserId: id, metadata: {email_domain: user.email?.split('@')[1] || null}});
        await deleteAccount(admin, id);
        return done({message: 'Conta encerrada a pedido do responsável.', closed: true});
      }
      default: return fail(400, 'Ação desconhecida.');
    }
  } catch (error) {
    console.error('[admin] ação falhou', op, error);
    return fail(500, error instanceof Error ? error.message : 'Falha ao aplicar a ação.');
  }
}
