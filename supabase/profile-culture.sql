-- Execute completo no SQL Editor. Adiciona afinidades culturais e o item fixado (música, filme ou livro) ao perfil.
-- Seguro para rodar mais de uma vez; não altera dados existentes.
begin;
alter table public.profiles
  add column if not exists culture_tags text[] not null default '{}',
  add column if not exists pinned_item jsonb;
alter table public.profiles drop constraint if exists apollux_profile_culture;
alter table public.profiles add constraint apollux_profile_culture check (
  culture_tags <@ array['musica','cinema','series','games','livros','esportes']::text[]
  and cardinality(culture_tags) <= 6
  and (pinned_item is null or (
    jsonb_typeof(pinned_item) = 'object'
    and pinned_item->>'kind' in ('music','movie','book')
    and char_length(coalesce(pinned_item->>'id','')) between 1 and 64
    and char_length(coalesce(pinned_item->>'title','')) between 1 and 140
    and char_length(coalesce(pinned_item->>'subtitle','')) <= 140
    and (pinned_item->>'cover' is null or (char_length(pinned_item->>'cover') <= 2048 and pinned_item->>'cover' like 'https://%'))
  ))
);
grant select(culture_tags,pinned_item) on public.profiles to anon,authenticated;
grant insert(culture_tags,pinned_item) on public.profiles to authenticated;
grant update(culture_tags,pinned_item) on public.profiles to authenticated;
commit;
