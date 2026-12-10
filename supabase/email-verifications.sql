-- Verificação de e-mail própria (código de 6 dígitos enviado pelo Resend).
-- Execute no SQL Editor depois de profile-evolution.sql. Mantenha "Confirm email" LIGADO em
-- Authentication → Providers → Email: a conta nasce sem confirmação (criada pelo servidor, sem
-- e-mail do Supabase) e o próprio Supabase barra o login até o código ser conferido.
begin;

create table if not exists public.email_verifications (
 email text primary key check(email = lower(email) and char_length(email) <= 254),
 user_id uuid not null references auth.users(id) on delete cascade,
 code_hash text not null check(char_length(code_hash) = 64),
 expires_at timestamptz not null,
 attempts integer not null default 0,
 sent_at timestamptz not null default now(),
 window_start timestamptz not null default now(),
 send_count integer not null default 1
);
create index if not exists email_verifications_expiry on public.email_verifications(expires_at);
alter table public.email_verifications enable row level security;
-- Só o servidor (service_role) lê e grava: nenhum cliente vê hash, tentativas ou dono.
revoke all on public.email_verifications from public,anon,authenticated;
grant all on public.email_verifications to service_role;

alter table public.profiles add column if not exists email_verified boolean not null default false;
update public.profiles p set email_verified = true from auth.users u where p.id = u.id and u.email_confirmed_at is not null and not p.email_verified;

-- Conta existente pelo e-mail (para reenviar o código a cadastros ainda não confirmados).
create or replace function public.apollux_auth_user_by_email(target_email text)
returns table(id uuid, confirmed boolean) language sql stable security definer set search_path='' as $$
 select u.id, u.email_confirmed_at is not null from auth.users u where lower(u.email) = lower(target_email) limit 1
$$;

-- Grava um código novo (15 min). Retorna 0 se gravou ou os segundos que faltam para poder reenviar
-- (60 s entre envios e no máximo 6 envios por hora para o mesmo e-mail).
create or replace function public.apollux_store_email_code(target_email text, target_user uuid, new_hash text)
returns integer language plpgsql security definer set search_path='' as $$
declare stored boolean; current_row public.email_verifications;
begin
 insert into public.email_verifications as v(email,user_id,code_hash,expires_at)
 values(lower(target_email), target_user, new_hash, now() + interval '15 minutes')
 on conflict(email) do update set
  user_id = excluded.user_id, code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = now(),
  send_count = case when v.window_start < now() - interval '1 hour' then 1 else v.send_count + 1 end,
  window_start = case when v.window_start < now() - interval '1 hour' then now() else v.window_start end
 where v.sent_at < now() - interval '60 seconds' and (v.window_start < now() - interval '1 hour' or v.send_count < 6)
 returning true into stored;
 if stored then return 0; end if;
 select * into current_row from public.email_verifications v where v.email = lower(target_email);
 if current_row.send_count >= 6 and current_row.window_start >= now() - interval '1 hour' then
  return greatest(1, ceil(extract(epoch from current_row.window_start + interval '1 hour' - now()))::integer);
 end if;
 return greatest(1, ceil(extract(epoch from current_row.sent_at + interval '60 seconds' - now()))::integer);
end $$;

-- Confere um código: cada chamada gasta uma tentativa (máx. 5). Acertou → apaga o registro e devolve o dono.
create or replace function public.apollux_check_email_code(target_email text, candidate_hash text)
returns table(status text, user_id uuid) language plpgsql security definer set search_path='' as $$
declare current_row public.email_verifications;
begin
 update public.email_verifications v set attempts = v.attempts + 1
 where v.email = lower(target_email) and v.attempts < 5 and v.expires_at > now()
 returning v.* into current_row;
 if not found then
  select * into current_row from public.email_verifications v where v.email = lower(target_email);
  if not found then return query select 'missing'::text, null::uuid;
  elsif current_row.expires_at <= now() then return query select 'expired'::text, null::uuid;
  else return query select 'locked'::text, null::uuid; end if;
  return;
 end if;
 if current_row.code_hash = candidate_hash then
  delete from public.email_verifications v where v.email = current_row.email;
  return query select 'ok'::text, current_row.user_id;
 else
  return query select 'invalid'::text, null::uuid;
 end if;
end $$;

revoke all on function public.apollux_auth_user_by_email(text) from public,anon,authenticated;
revoke all on function public.apollux_store_email_code(text,uuid,text) from public,anon,authenticated;
revoke all on function public.apollux_check_email_code(text,text) from public,anon,authenticated;
grant execute on function public.apollux_auth_user_by_email(text) to service_role;
grant execute on function public.apollux_store_email_code(text,uuid,text) to service_role;
grant execute on function public.apollux_check_email_code(text,text) to service_role;
notify pgrst,'reload schema';
commit;
