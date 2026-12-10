import type {SupabaseClient} from '@supabase/supabase-js';
import {profileImage} from './profile';
import {validTrackId} from './vibe';

/** Afinidades culturais que a pessoa escolhe mostrar no perfil (mesmos grupos da sidebar). */
export const cultureTags = [
  {id: 'musica', label: 'Música'},
  {id: 'cinema', label: 'Cinema'},
  {id: 'series', label: 'Séries'},
  {id: 'games', label: 'Games'},
  {id: 'livros', label: 'Livros'},
  {id: 'esportes', label: 'Esportes'},
] as const;
export type CultureTag = typeof cultureTags[number]['id'];

export type PinnedKind = 'music' | 'movie' | 'book';
/** Música, filme ou livro fixado no card "Vibe" do perfil. */
export type PinnedItem = {kind: PinnedKind; id: string; title: string; subtitle: string; cover: string | null};
export type ProfileCulture = {tags: CultureTag[]; pinned: PinnedItem | null};
export const emptyCulture: ProfileCulture = {tags: [], pinned: null};

const tagIds = new Set<string>(cultureTags.map(tag => tag.id));
const kinds = new Set<string>(['music', 'movie', 'book']);
const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

export function normalizeTags(value: unknown): CultureTag[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((tag): tag is CultureTag => typeof tag === 'string' && tagIds.has(tag)))].slice(0, cultureTags.length);
}

export function normalizePinned(value: unknown): PinnedItem | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const kind = typeof raw.kind === 'string' && kinds.has(raw.kind) ? raw.kind as PinnedKind : null;
  const id = text(raw.id, 64), title = text(raw.title, 140);
  if (!kind || !id || !title) return null;
  if (kind === 'music' && !validTrackId(id)) return null;
  return {kind, id, title, subtitle: text(raw.subtitle, 140), cover: profileImage(typeof raw.cover === 'string' ? raw.cover : null)};
}

/** Lido à parte do perfil: se a migração ainda não rodou, o resto do perfil continua funcionando. */
export async function loadProfileCulture(client: SupabaseClient, id: string): Promise<ProfileCulture> {
  const result = await client.from('profiles').select('culture_tags,pinned_item').eq('id', id).maybeSingle();
  if (result.error || !result.data) return emptyCulture;
  const row = result.data as {culture_tags?: unknown; pinned_item?: unknown};
  return {tags: normalizeTags(row.culture_tags), pinned: normalizePinned(row.pinned_item)};
}

export async function saveProfileCulture(client: SupabaseClient, id: string, culture: ProfileCulture) {
  const result = await client.from('profiles').update({culture_tags: normalizeTags(culture.tags), pinned_item: normalizePinned(culture.pinned)}).eq('id', id);
  return !result.error;
}

export const pinnedLabel: Record<PinnedKind, string> = {music: 'Na vibe de', movie: 'Filme favorito', book: 'Livro de cabeceira'};
