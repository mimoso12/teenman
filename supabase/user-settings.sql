-- Execute completo no SQL Editor (depois de schema.sql, social.sql e notifications.sql).
-- Configurações da conta: privacidade, respostas, notificações, áudio, interesses e Apollux AI,
-- além de contas silenciadas/bloqueadas. As regras valem no banco, não só na interface.
begin;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_private boolean not null default false,
  reply_policy text not null default 'everyone',
  live_rooms boolean not null default true,
  notify_comment boolean not null default true,
  notify_like boolean not null default true,
  notify_repost boolean not null default true,
  notify_follow boolean not null default true,
  stage_effects boolean not null default true,
  interests text[] not null default '{}',
  ai_tone text not null default 'direto',
  updated_at timestamptz not null default now(),
  constraint apollux_settings_values check (
    reply_policy in ('everyone','following','nobody')
    and ai_tone in ('direto','divertido','critico')
    and interests <@ array['music','cinema','games','books']::text[]
  )
);
alter table public.user_settings enable row level security;
revoke all on public.user_settings from anon, authenticated;
grant select, insert, update on public.user_settings to authenticated;
drop policy if exists apollux_settings_owner_read on public.user_settings;
drop policy if exists apollux_settings_owner_insert on public.user_settings;
drop policy if exists apollux_settings_owner_update on public.user_settings;
create policy apollux_settings_owner_read on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy apollux_settings_owner_insert on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy apollux_settings_owner_update on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'mute' check (kind in ('mute','block')),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, insert, update, delete on public.user_blocks to authenticated;
drop policy if exists apollux_blocks_owner on public.user_blocks;
create policy apollux_blocks_owner on public.user_blocks for all to authenticated using ((select auth.uid()) = blocker_id) with check ((select auth.uid()) = blocker_id);

-- Quem pode ver os posts de um autor: o próprio autor; ninguém que ele bloqueou;
-- em conta privada, só as pessoas que o autor segue.
create or replace function public.apollux_post_visible(author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(author = auth.uid(), false) or (
    not exists (select 1 from public.user_blocks b where b.blocker_id = author and b.blocked_id = auth.uid() and b.kind = 'block')
    and (
      not coalesce((select s.is_private from public.user_settings s where s.user_id = author), false)
      or exists (select 1 from public.follows f where f.follower_id = author and f.following_id = auth.uid())
    )
  );
$$;
revoke all on function public.apollux_post_visible(uuid) from public;
grant execute on function public.apollux_post_visible(uuid) to anon, authenticated;
drop policy if exists "Leitura do feed publico" on public.posts;
drop policy if exists apollux_posts_visible on public.posts;
create policy apollux_posts_visible on public.posts for select using (public.apollux_post_visible(author_id));

-- Respostas: respeita a política de quem publicou e os bloqueios.
create or replace function teenman_private.apollux_reply_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; policy text;
begin
  select p.author_id into owner from public.posts p where p.id = new.post_id;
  if owner is null or owner = new.author_id then return new; end if;
  if exists (select 1 from public.user_blocks b where b.blocker_id = owner and b.blocked_id = new.author_id and b.kind = 'block') then
    raise exception 'apollux_replies_blocked' using errcode = '42501';
  end if;
  select s.reply_policy into policy from public.user_settings s where s.user_id = owner;
  if policy = 'nobody' or (policy = 'following' and not exists (select 1 from public.follows f where f.follower_id = owner and f.following_id = new.author_id)) then
    raise exception 'apollux_replies_restricted' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function teenman_private.apollux_reply_guard() from public, anon, authenticated;
drop trigger if exists apollux_reply_guard on public.post_comments;
create trigger apollux_reply_guard before insert on public.post_comments for each row execute function teenman_private.apollux_reply_guard();

-- Notificações: descarta alertas que a pessoa desligou e os de contas silenciadas/bloqueadas.
-- Vale para o trigger social e para inserções diretas; o push lê desta tabela, então também respeita.
create or replace function teenman_private.apollux_notification_filter() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.user_settings;
begin
  if exists (select 1 from public.user_blocks b where b.blocker_id = new.user_id and b.blocked_id = new.actor_id) then return null; end if;
  select * into s from public.user_settings where user_id = new.user_id;
  if found and (
    (new.type = 'comment' and not s.notify_comment) or (new.type = 'like' and not s.notify_like)
    or (new.type = 'repost' and not s.notify_repost) or (new.type = 'follow' and not s.notify_follow)
  ) then return null; end if;
  return new;
end $$;
revoke all on function teenman_private.apollux_notification_filter() from public, anon, authenticated;
drop trigger if exists apollux_notification_filter on public.notifications;
create trigger apollux_notification_filter before insert on public.notifications for each row execute function teenman_private.apollux_notification_filter();

notify pgrst, 'reload schema';
commit;
