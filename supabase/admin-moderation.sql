-- Painel administrativo, jurídico e de moderação do Apollux (/admin).
-- Execute no SQL Editor do Supabase DEPOIS de moderation.sql, guardian-links.sql e verifications.sql.
-- O arquivo é repetível (idempotente) e não apaga dados existentes.
--
-- Base legal coberta: Termos 1.3 a 1.11 e Regras 3.12/3.13; ECA Digital (Lei 15.211/2025) arts. 13, 24, 27 a 33;
-- LGPD arts. 8º, 14, 16, 18, 19, 46 e 48; Resolução CD/ANPD 15/2024; Marco Civil art. 15.
--
-- Todas as tabelas abaixo são lidas e gravadas só pelo servidor (service_role), exceto onde indicado:
-- nenhum cliente comum vê denúncias de outros, logs, hashes ou pedidos.
begin;

------------------------------------------------------------------------------------------------
-- 1. Cargos e estado de moderação no perfil
------------------------------------------------------------------------------------------------
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists staff_role text not null default 'member';
alter table public.profiles add column if not exists suspended_until timestamptz;
alter table public.profiles add column if not exists monetization_blocked_until timestamptz;
alter table public.profiles add column if not exists age_verified boolean not null default false;
alter table public.profiles add column if not exists age_verified_at timestamptz;
alter table public.profiles drop constraint if exists profiles_staff_role_check;
alter table public.profiles add constraint profiles_staff_role_check check (staff_role in ('member','moderator','legal','admin'));
create index if not exists profiles_staff on public.profiles(is_admin) where is_admin;
create index if not exists profiles_suspended on public.profiles(suspended_until) where suspended_until is not null;
-- O próprio usuário pode saber se está suspenso (o app mostra o aviso), mas não alterar.
grant select(suspended_until) on public.profiles to authenticated;

create schema if not exists teenman_private;
revoke all on schema teenman_private from public,anon,authenticated;

-- Mesmo que uma instalação antiga conceda UPDATE na tabela inteira, cliente nenhum mexe nestes campos.
create or replace function teenman_private.protect_staff_columns() returns trigger
language plpgsql set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
  if TG_OP='INSERT' and (new.is_admin or new.staff_role<>'member' or new.suspended_until is not null
     or new.monetization_blocked_until is not null or new.age_verified) then
   raise exception 'Campos administrativos não podem ser definidos pelo usuário.' using errcode='42501';
  end if;
  if TG_OP='UPDATE' and (new.is_admin is distinct from old.is_admin or new.staff_role is distinct from old.staff_role
     or new.suspended_until is distinct from old.suspended_until
     or new.monetization_blocked_until is distinct from old.monetization_blocked_until
     or new.age_verified is distinct from old.age_verified or new.age_verified_at is distinct from old.age_verified_at) then
   raise exception 'Campos administrativos não podem ser alterados pelo usuário.' using errcode='42501';
  end if;
 end if;
 return new;
end $$;
revoke all on function teenman_private.protect_staff_columns() from public,anon,authenticated;
drop trigger if exists teenman_protect_staff_columns on public.profiles;
create trigger teenman_protect_staff_columns before insert or update on public.profiles
 for each row execute function teenman_private.protect_staff_columns();

-- Suspensão também bloqueia publicar e entrar em salas: as políticas restritivas de moderation.sql
-- já chamam esta função, então basta ela considerar a suspensão ativa.
create or replace function public.is_current_user_banned() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select p.is_banned or coalesce(p.suspended_until > now(), false)
   from public.profiles p where p.id::text=(select auth.uid())::text), false)
$$;
revoke all on function public.is_current_user_banned() from public,anon;
grant execute on function public.is_current_user_banned() to authenticated;

------------------------------------------------------------------------------------------------
-- 2. Denúncias (amplia a tabela de moderation.sql: sem denúncia anônima, reporter_id continua obrigatório)
------------------------------------------------------------------------------------------------
alter table public.reports add column if not exists reported_user_id uuid references auth.users(id) on delete set null;
alter table public.reports add column if not exists severity text;
alter table public.reports add column if not exists resolution text;
alter table public.reports add column if not exists resolved_by uuid references auth.users(id) on delete set null;
alter table public.reports add column if not exists resolved_at timestamptz;
alter table public.reports add column if not exists evidence_preserved boolean not null default false;
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('post','room','profile','comment','message'));
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (status in ('pending','reviewed','dismissed','actioned','bad_faith'));
alter table public.reports drop constraint if exists reports_severity_check;
alter table public.reports add constraint reports_severity_check check (severity is null or severity in ('none','bad_faith','light','grave','grave_repeat','gravissima'));
create index if not exists reports_queue on public.reports(status,created_at) where status='pending';
create index if not exists reports_target on public.reports(target_type,target_id);
create index if not exists reports_reported_user on public.reports(reported_user_id,created_at desc);

------------------------------------------------------------------------------------------------
-- 3. Resultado das verificações de idade/conta: só o resultado, o moderador e a data.
--    A imagem/selfie é apagada do Storage no mesmo instante da decisão (ECA Digital art. 13).
------------------------------------------------------------------------------------------------
create table if not exists public.age_verifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 verification_id uuid,
 purpose text not null check (purpose in ('age','account')),
 method text not null check (method in ('document','selfie','account_documents','manual')),
 age_verified boolean not null,
 result text not null check (result in ('approved','rejected','mismatch')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz not null default now(),
 files_purged_at timestamptz,
 note text check (char_length(note) <= 500)
);
create index if not exists age_verifications_user on public.age_verifications(user_id,reviewed_at desc);
alter table public.age_verifications enable row level security;
revoke all on public.age_verifications from public,anon,authenticated;
grant all on public.age_verifications to service_role;

------------------------------------------------------------------------------------------------
-- 4. Ações de moderação: livro-razão somente de inclusão (reversões são novas linhas)
------------------------------------------------------------------------------------------------
create table if not exists public.moderation_actions (
 id uuid primary key default gen_random_uuid(),
 target_user_id uuid references auth.users(id) on delete set null,
 report_id uuid, -- sem FK: reports.id pode ser text em instalações antigas
 action text not null check (action in ('warning','suspension','ban','unban','lift_suspension','content_removed',
   'evidence_preserved','report_dismissed','bad_faith','age_verified','role_changed','room_ended','reversal','account_closed')),
 severity text check (severity is null or severity in ('none','bad_faith','light','grave','grave_repeat','gravissima')),
 reason text not null check (char_length(trim(reason)) between 3 and 2000),
 rule_ref text,
 content_type text,
 content_id text,
 evidence jsonb,
 preserve_until timestamptz,
 expires_at timestamptz,
 monetization_cut boolean not null default false,
 review_kind text not null default 'human' check (review_kind in ('human','automated')),
 reverses uuid references public.moderation_actions(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists moderation_actions_user on public.moderation_actions(target_user_id,created_at desc);
create index if not exists moderation_actions_warnings on public.moderation_actions(target_user_id,expires_at) where action='warning';
create index if not exists moderation_actions_report on public.moderation_actions(report_id);
alter table public.moderation_actions enable row level security;
revoke all on public.moderation_actions from public,anon,authenticated;
grant select,insert on public.moderation_actions to service_role;

create or replace function teenman_private.append_only() returns trigger
language plpgsql set search_path='' as $$
begin
 -- Logs de acesso podem ser descartados depois do prazo de retenção (Marco Civil art. 15: 6 meses).
 if TG_OP='DELETE' and TG_TABLE_NAME='audit_logs' and old.retention_until is not null and old.retention_until < now() then
  return old;
 end if;
 raise exception 'Registro imutável: % em % não é permitido.', TG_OP, TG_TABLE_NAME using errcode='42501';
end $$;
revoke all on function teenman_private.append_only() from public,anon,authenticated;
drop trigger if exists teenman_moderation_append_only on public.moderation_actions;
create trigger teenman_moderation_append_only before update or delete on public.moderation_actions
 for each row execute function teenman_private.append_only();

------------------------------------------------------------------------------------------------
-- 5. Contestações (ECA Digital art. 30): resposta humana obrigatória em até 15 dias
------------------------------------------------------------------------------------------------
create table if not exists public.appeals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 moderation_action_id uuid references public.moderation_actions(id) on delete set null,
 channel text not null default 'email' check (channel in ('email','app')),
 message text not null check (char_length(trim(message)) between 3 and 4000),
 status text not null default 'open' check (status in ('open','upheld','reversed')),
 response text check (char_length(response) <= 4000),
 responded_by uuid references auth.users(id) on delete set null,
 responded_at timestamptz,
 received_at timestamptz not null default now(),
 due_at timestamptz not null default now() + interval '15 days',
 created_at timestamptz not null default now(),
 check (status='open' or (responded_by is not null and char_length(trim(response)) >= 10))
);
create index if not exists appeals_open on public.appeals(status,due_at) where status='open';
alter table public.appeals enable row level security;
revoke all on public.appeals from public,anon,authenticated;
grant select,insert(user_id,moderation_action_id,channel,message) on public.appeals to authenticated;
grant all on public.appeals to service_role;
drop policy if exists appeals_own_read on public.appeals;
drop policy if exists appeals_own_insert on public.appeals;
create policy appeals_own_read on public.appeals for select to authenticated using ((select auth.uid())::text=user_id::text);
create policy appeals_own_insert on public.appeals for insert to authenticated with check ((select auth.uid())::text=user_id::text and channel='app');

------------------------------------------------------------------------------------------------
-- 6. Trilha de auditoria imutável
------------------------------------------------------------------------------------------------
create table if not exists public.audit_logs (
 id bigint generated always as identity primary key,
 created_at timestamptz not null default clock_timestamp(),
 category text not null check (category in ('moderation','accounts_legal','security_access','lgpd_monetization')),
 action text not null check (char_length(action) between 2 and 80),
 actor_id uuid,
 actor_email text,
 target_user_id uuid,
 target_type text,
 target_id text,
 reason text check (char_length(reason) <= 2000),
 metadata jsonb not null default '{}'::jsonb,
 ip_hash text,
 user_agent text check (char_length(user_agent) <= 300),
 retention_until timestamptz
);
-- Sem FK em actor/target: o histórico sobrevive à exclusão das contas.
create index if not exists audit_logs_time on public.audit_logs(created_at desc);
create index if not exists audit_logs_category on public.audit_logs(category,created_at desc);
create index if not exists audit_logs_target on public.audit_logs(target_user_id,created_at desc);
create index if not exists audit_logs_actor on public.audit_logs(actor_id,created_at desc);
create index if not exists audit_logs_retention on public.audit_logs(retention_until) where retention_until is not null;
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from public,anon,authenticated;
grant select,insert,delete on public.audit_logs to service_role;
drop trigger if exists teenman_audit_append_only on public.audit_logs;
create trigger teenman_audit_append_only before update or delete on public.audit_logs
 for each row execute function teenman_private.append_only();

-- Descarte dos logs de acesso vencidos. Agende com pg_cron (ex.: diário) ou rode manualmente.
create or replace function public.purge_expired_access_logs() returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 delete from public.audit_logs where retention_until is not null and retention_until < now();
 get diagnostics n = row_count;
 delete from public.banned_hashes where expires_at < now();
 return n;
end $$;
revoke all on function public.purge_expired_access_logs() from public,anon,authenticated;
grant execute on function public.purge_expired_access_logs() to service_role;

------------------------------------------------------------------------------------------------
-- 7. Bloqueio de recadastro após banimento gravíssimo: só hashes (HMAC-SHA-256) de IP e e-mail, por 180 dias
------------------------------------------------------------------------------------------------
create table if not exists public.banned_hashes (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('ip','email')),
 value_hash text not null check (char_length(value_hash)=64),
 reason text not null default 'gravissima',
 source_user_id uuid,
 created_by uuid,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now() + interval '180 days'
);
create index if not exists banned_hashes_lookup on public.banned_hashes(kind,value_hash,expires_at);
alter table public.banned_hashes enable row level security;
revoke all on public.banned_hashes from public,anon,authenticated;
grant all on public.banned_hashes to service_role;

------------------------------------------------------------------------------------------------
-- 8. Pedidos do titular (LGPD art. 18): acesso/portabilidade em 15 dias (art. 19, II), exclusão em 30 dias
------------------------------------------------------------------------------------------------
create table if not exists public.lgpd_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete set null,
 requester_email text not null check (char_length(requester_email) <= 254),
 requester_is_guardian boolean not null default false,
 kind text not null check (kind in ('confirmation','access','portability','correction','deletion','revocation','information')),
 details text check (char_length(details) <= 4000),
 status text not null default 'open' check (status in ('open','in_progress','done','rejected')),
 response text check (char_length(response) <= 4000),
 handled_by uuid references auth.users(id) on delete set null,
 handled_at timestamptz,
 received_at timestamptz not null default now(),
 due_at timestamptz not null,
 created_at timestamptz not null default now()
);
create or replace function teenman_private.lgpd_due() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.due_at is null then
  new.due_at := new.received_at + case when new.kind='deletion' then interval '30 days' else interval '15 days' end;
 end if;
 return new;
end $$;
revoke all on function teenman_private.lgpd_due() from public,anon,authenticated;
drop trigger if exists teenman_lgpd_due on public.lgpd_requests;
create trigger teenman_lgpd_due before insert on public.lgpd_requests for each row execute function teenman_private.lgpd_due();
create index if not exists lgpd_requests_open on public.lgpd_requests(status,due_at) where status in ('open','in_progress');
alter table public.lgpd_requests enable row level security;
revoke all on public.lgpd_requests from public,anon,authenticated;
grant select,insert(user_id,requester_email,kind,details) on public.lgpd_requests to authenticated;
grant all on public.lgpd_requests to service_role;
drop policy if exists lgpd_own_read on public.lgpd_requests;
drop policy if exists lgpd_own_insert on public.lgpd_requests;
create policy lgpd_own_read on public.lgpd_requests for select to authenticated using ((select auth.uid())::text=user_id::text);
create policy lgpd_own_insert on public.lgpd_requests for insert to authenticated with check ((select auth.uid())::text=user_id::text);

------------------------------------------------------------------------------------------------
-- 9. Programa de Monetização (80% criador / 20% Apollux)
------------------------------------------------------------------------------------------------
create table if not exists public.monetization_applications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
 account_kind text not null default 'personal' check (account_kind in ('personal','business','managed_minor')),
 holder_age int check (holder_age between 0 and 120),
 artist_age int check (artist_age between 0 and 120),
 payout_target text check (payout_target in ('self','guardian_or_court')),
 alvara_number text check (char_length(alvara_number) <= 60),
 guardian_confirmed boolean not null default false,
 program_version text,
 note text check (char_length(note) <= 1000),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create unique index if not exists monetization_one_open on public.monetization_applications(user_id) where status in ('pending','approved');
create index if not exists monetization_queue on public.monetization_applications(status,created_at);
alter table public.monetization_applications enable row level security;
revoke all on public.monetization_applications from public,anon,authenticated;
grant select on public.monetization_applications to authenticated;
grant all on public.monetization_applications to service_role;
drop policy if exists monetization_own_read on public.monetization_applications;
create policy monetization_own_read on public.monetization_applications for select to authenticated using ((select auth.uid())::text=user_id::text);

create table if not exists public.monetization_payouts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 period date not null,
 gross_cents bigint not null check (gross_cents >= 0),
 creator_cents bigint generated always as ((gross_cents * 80) / 100) stored,
 apollux_cents bigint generated always as (gross_cents - (gross_cents * 80) / 100) stored,
 status text not null default 'scheduled' check (status in ('scheduled','paid','held')),
 paid_at timestamptz,
 hold_reason text check (char_length(hold_reason) <= 500),
 created_at timestamptz not null default now(),
 unique (user_id, period)
);
create index if not exists monetization_payouts_period on public.monetization_payouts(period desc);
alter table public.monetization_payouts enable row level security;
revoke all on public.monetization_payouts from public,anon,authenticated;
grant select on public.monetization_payouts to authenticated;
grant all on public.monetization_payouts to service_role;
drop policy if exists payouts_own_read on public.monetization_payouts;
create policy payouts_own_read on public.monetization_payouts for select to authenticated using ((select auth.uid())::text=user_id::text);

------------------------------------------------------------------------------------------------
-- 10. Incidentes de segurança (LGPD art. 48; Res. CD/ANPD 15/2024: 3 dias úteis)
------------------------------------------------------------------------------------------------
create table if not exists public.security_incidents (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(trim(title)) between 3 and 160),
 description text not null check (char_length(trim(description)) between 3 and 4000),
 severity text not null check (severity in ('low','medium','high','critical')),
 data_categories text[] not null default '{}',
 affected_count int check (affected_count >= 0),
 affects_minors boolean not null default false,
 detected_at timestamptz not null,
 anpd_deadline timestamptz not null,
 anpd_notified_at timestamptz,
 anpd_protocol text check (char_length(anpd_protocol) <= 120),
 holders_notified_at timestamptz,
 measures text check (char_length(measures) <= 4000),
 status text not null default 'open' check (status in ('open','notified','closed')),
 reported_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 closed_at timestamptz
);
create index if not exists security_incidents_open on public.security_incidents(status,anpd_deadline) where status<>'closed';
alter table public.security_incidents enable row level security;
revoke all on public.security_incidents from public,anon,authenticated;
grant all on public.security_incidents to service_role;

notify pgrst,'reload schema';
commit;

-- Para promover a primeira pessoa da equipe (rode uma vez, trocando o e-mail):
-- update public.profiles set is_admin=true, staff_role='admin' where id=(select id from auth.users where email='voce@exemplo.com');
