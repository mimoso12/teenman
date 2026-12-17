-- Vínculo de contas de adolescentes (13 a 15 anos) a um responsável legal.
-- ECA Digital (Lei 15.211/2025), art. 24, e Código Civil, art. 3º.
-- Execute no SQL Editor do Supabase depois de email-verifications.sql.
-- A idade e o status do vínculo ficam em auth.users.raw_app_meta_data (só o servidor escreve):
--   birth_date, age_group ('teen_linked' | 'teen' | 'adult'), guardian_status ('pending' | 'confirmed' | 'not_required').
begin;

create table if not exists public.guardian_links (
 id uuid primary key default gen_random_uuid(),
 minor_id uuid not null references auth.users(id) on delete cascade,
 guardian_name text not null check(char_length(guardian_name) between 3 and 80),
 guardian_email text not null check(guardian_email = lower(guardian_email) and char_length(guardian_email) <= 254),
 token_hash text not null unique check(char_length(token_hash) = 64),
 status text not null default 'pending' check(status in ('pending','confirmed','revoked','denied')),
 created_at timestamptz not null default now(),
 sent_at timestamptz not null default now(),
 confirmed_at timestamptz,
 revoked_at timestamptz,
 terms_version text,
 confirmed_ip text,
 confirmed_user_agent text
);
create index if not exists guardian_links_minor on public.guardian_links(minor_id);
-- Um vínculo ativo (pendente ou confirmado) por adolescente.
create unique index if not exists guardian_links_active on public.guardian_links(minor_id) where status in ('pending','confirmed');

alter table public.guardian_links enable row level security;
-- Só o servidor (service_role) lê e grava: nenhum cliente vê e-mail do responsável nem token.
revoke all on public.guardian_links from public,anon,authenticated;
grant all on public.guardian_links to service_role;

commit;
