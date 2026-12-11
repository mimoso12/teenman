import type {TaleId} from '../../lib/fairy-tales';

export type FoundTrack = {id: string; name: string; artist: string};
export type TaleTrack = {
  /** Buscas no catálogo do Disco Voador, em ordem de preferência. */
  queries: string[];
  /** Reconhece a faixa certa entre os resultados; sem acerto, vale o primeiro resultado da primeira busca. */
  match: (track: FoundTrack) => boolean;
  /** Segundo em que a faixa começa (só com a faixa completa; a prévia de 30 s toca do início). */
  start: number;
};

const has = (pattern: RegExp) => (track: FoundTrack) => pattern.test(track.name);

/** A faixa real de cada easter egg, tocada pelo mesmo motor de busca e player do Disco Voador. */
export const taleTracks: Record<TaleId, TaleTrack> = {
  neverland: {queries: ['James Newton Howard Flying'], match: track => /flying/i.test(track.name) && /newton howard/i.test(track.artist), start: 60},
  'jolly-roger': {queries: ["He's a Pirate", 'Jolly Roger pirate theme'], match: has(/he'?s a pirate|jolly roger/i), start: 0},
  wonderland: {queries: ['Alice in Wonderland theme'], match: has(/alice|wonderland/i), start: 0},
  mirror: {queries: ['A Dream Is a Wish Your Heart Makes', 'Cinderella waltz'], match: has(/dream is a wish|cinderella|waltz/i), start: 0},
  rose: {queries: ['Beauty and the Beast instrumental'], match: has(/beauty and the beast/i), start: 0},
  lamp: {queries: ['A Whole New World instrumental'], match: has(/whole new world/i), start: 0},
  authentic: {queries: ['Spektrem Shine'], match: track => /shine/i.test(track.name) && /spektrem/i.test(track.artist), start: 45},
  'wish-star': {queries: ['When You Wish Upon a Star'], match: has(/wish upon a star/i), start: 0},
  'voxel-sunset': {queries: ['C418 Sweden'], match: track => /sweden/i.test(track.name) && /c418/i.test(track.artist), start: 0},
  savanna: {queries: ['Hakuna Matata'], match: has(/hakuna matata/i), start: 0},
  tacos: {queries: ["Parry Gripp It's Raining Tacos"], match: has(/raining\s+tacos/i), start: 0},
};
