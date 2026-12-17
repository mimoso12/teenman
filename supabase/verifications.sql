-- Verificação de idade e de contas (empresa / artista mirim) e bloqueio de recadastro.
-- Execute no SQL Editor do Supabase depois de guardian-links.sql e moderation.sql.
-- Imagens ficam num bucket PRIVADO e são apagadas assim que a revisão termina (ECA Digital art. 13;
-- orientações da ANPD sobre aferição de idade): a tabela guarda só o resultado.
begin;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('verifications','verifications',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Sem policies em storage.objects para este bucket: só o service_role lê e grava.

create table if not exists public.verifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 purpose text not null check(purpose in ('age','account')),
 method text not null check(method in ('document','selfie','account_documents')),
 files text[] not null default '{}',
 declared_birth_date date,
 status text not null default 'pending' check(status in ('pending','approved','rejected','mismatch')),
 note text check(char_length(note) <= 500),
 ip_hash text,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by text
);
create index if not exists verifications_pending on public.verifications(status,created_at) where status='pending';
create index if not exists verifications_user on public.verifications(user_id,created_at desc);
alter table public.verifications enable row level security;
revoke all on public.verifications from public,anon,authenticated;
grant all on public.verifications to service_role;

-- Bloqueio temporário de NOVOS cadastros (não de navegação) após fraude de idade comprovada.
-- Guarda só hashes (HMAC) do IP e do e-mail, por 6 meses.
create table if not exists public.signup_blocks (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('ip','email')),
 value_hash text not null check(char_length(value_hash)=64),
 reason text not null default 'age_fraud',
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now() + interval '6 months'
);
create index if not exists signup_blocks_lookup on public.signup_blocks(kind,value_hash,expires_at);
alter table public.signup_blocks enable row level security;
revoke all on public.signup_blocks from public,anon,authenticated;
grant all on public.signup_blocks to service_role;

commit;
