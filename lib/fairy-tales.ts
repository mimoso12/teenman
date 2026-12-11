// Núcleo leve dos contos secretos: gatilhos, selos e persistência.
// Nada aqui importa three.js; as cenas 3D só carregam quando um conto abre.
import {supabase} from './supabase';

export type TaleId = 'neverland' | 'jolly-roger' | 'wonderland' | 'mirror' | 'rose' | 'lamp' | 'authentic' | 'tacos' | 'wish-star' | 'voxel-sunset' | 'savanna';
export type TriggerScope = 'search' | 'composer';

export type Tale = {
  id: TaleId;
  title: string;
  seal: string;
  hint: string;
  /** Troféu em vez de selo: aparece dourado na galeria e no aviso de desbloqueio. */
  trophy?: boolean;
  triggers: {phrase: string; scopes: TriggerScope[]}[];
};

const both: TriggerScope[] = ['search', 'composer'];

export const tales: Tale[] = [
  {id: 'neverland', title: 'Voo para a Terra do Nunca', seal: 'Terra do Nunca', hint: 'Um logotipo que, tocado vezes demais, aprende a voar.', triggers: [{phrase: 'terra do nunca', scopes: ['search']}]},
  {id: 'jolly-roger', title: 'Duelo no Jolly Roger', seal: 'Duelo no Jolly Roger', hint: 'Um capitão muito ressentido com um certo menino.', triggers: [{phrase: 'ho ho ho voce vai me pagar peter', scopes: both}]},
  {id: 'wonderland', title: 'Queda no País das Maravilhas', seal: 'País das Maravilhas', hint: 'Siga quem está sempre atrasado.', triggers: [{phrase: 'coelho branco', scopes: ['search']}, {phrase: 'pais das maravilhas', scopes: ['search']}]},
  {id: 'mirror', title: 'Espelho e Baile da Meia-Noite', seal: 'Sapatinho de Cristal', hint: 'Pergunte a quem reflete, ou ouça o disco à meia-noite.', triggers: [{phrase: 'espelho espelho meu', scopes: both}]},
  {id: 'rose', title: 'A Rosa Encantada', seal: 'Rosa Encantada', hint: 'Uma flor sob vidro, contando pétalas.', triggers: [{phrase: 'bela e a fera', scopes: ['search']}, {phrase: 'rosa encantada', scopes: ['search']}]},
  {id: 'lamp', title: 'Lâmpada e Tapete Voador', seal: 'Três Desejos', hint: 'Uma senha que abre cavernas.', triggers: [{phrase: 'aladdin', scopes: ['search']}, {phrase: 'aladim', scopes: ['search']}, {phrase: 'abre-te sesamo', scopes: ['search']}, {phrase: 'abre te sesamo', scopes: ['search']}]},
  {id: 'authentic', title: 'Shine — O Legado', seal: 'Lenda do Minecraft BR · Authentic', hint: 'Fala aí, galera! Uma palavra que brilha desde 2015.', trophy: true, triggers: [{phrase: 'shine', scopes: both}, {phrase: 'authentic', scopes: both}, {phrase: 'authenticgames', scopes: both}]},
  {id: 'tacos', title: 'Mega Slide — Chuva de Tacos', seal: 'Chuva de Tacos · Mega Slide', hint: 'Um meme musical em que o céu serve o almoço.', trophy: true, triggers: [{phrase: 'its raining tacos', scopes: both}, {phrase: "it's raining tacos", scopes: both}, {phrase: 'esta chovendo tacos', scopes: both}, {phrase: 'tacos', scopes: both}]},
  {id: 'wish-star', title: 'Castelo e a Estrela dos Desejos', seal: 'Estrela dos Desejos', hint: 'Toda história boa começa com as mesmas três palavras.', triggers: [{phrase: 'era uma vez', scopes: both}, {phrase: 'magia', scopes: both}]},
  {id: 'voxel-sunset', title: 'Pôr do Sol Voxel', seal: 'Noite Tranquila Voxel', hint: 'Um país nórdico que virou trilha de mundo quadrado.', triggers: [{phrase: 'c418', scopes: both}, {phrase: 'sweden', scopes: both}]},
  {id: 'savanna', title: 'Nascer do Sol na Savana', seal: 'Rei da Savana', hint: 'Duas palavras que querem dizer sem preocupações.', triggers: [{phrase: 'hakuna matata', scopes: both}, {phrase: 'simba', scopes: both}]},
];

/** Estes passam por cima do feed real; os outros abrem um portal próprio. */
export const OVERLAY_TALES: TaleId[] = ['neverland', 'jolly-roger', 'authentic', 'tacos', 'wish-star', 'voxel-sunset', 'savanna'];
export const isOverlayTale = (id: TaleId) => OVERLAY_TALES.includes(id);
export const portalTales = () => tales.filter(tale => !isOverlayTale(tale.id));
export const isTaleId = (value: string): value is TaleId => tales.some(tale => tale.id === value);

export const taleById = (id: TaleId) => tales.find(tale => tale.id === id)!;

export function normalizeTale(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

const matchers = new Map<string, RegExp>();
/** Palavra inteira: "shine" acende em "shine!" mas não em "sunshine". */
function hasPhrase(value: string, phrase: string) {
  let re = matchers.get(phrase);
  if (!re) {
    // Normalizada, a frase só tem letras, números, espaço e hífen: nada a escapar na regex.
    const safe = normalizeTale(phrase);
    re = new RegExp(`(^|[^a-z0-9])${safe}($|[^a-z0-9])`); matchers.set(phrase, re);
  }
  return re.test(value);
}

export function detectTale(text: string, scope: TriggerScope): TaleId | null {
  const value = normalizeTale(text);
  // Quatro letras no mínimo: o gatilho mais curto é "c418".
  if (value.length < 4) return null;
  for (const tale of tales) for (const trigger of tale.triggers) {
    if (trigger.scopes.includes(scope) && hasPhrase(value, trigger.phrase)) return tale.id;
  }
  return null;
}

/** Dispara só na transição: digitar a frase abre o conto uma vez, sem reabrir a cada tecla. */
export function createTaleWatcher(scope: TriggerScope) {
  let last: TaleId | null = null;
  return (text: string) => {
    const found = detectTale(text, scope);
    if (found && found !== last) openTale(found);
    last = found;
    return found;
  };
}

export const OPEN_EVENT = 'apollux-tale-open';
export const SEALS_EVENT = 'apollux-tale-seals';
const STORAGE_KEY = 'apollux-contos';

export function openTale(id: TaleId) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<TaleId>(OPEN_EVENT, {detail: id}));
}

const validIds = new Set(tales.map(tale => tale.id));
export function cleanSeals(value: unknown): TaleId[] {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is TaleId => typeof item === 'string' && validIds.has(item as TaleId)))] : [];
}

export function readSeals(): TaleId[] {
  if (typeof window === 'undefined') return [];
  try { return cleanSeals(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); } catch { return []; }
}

export function writeSeals(seals: TaleId[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seals)); } catch { /* Modo privado: os selos valem só nesta sessão. */ }
  window.dispatchEvent(new CustomEvent<TaleId[]>(SEALS_EVENT, {detail: seals}));
}

/** Meia-noite mágica: 00:00 a 00:05 no relógio de quem está ouvindo. */
export function isMidnightWindow(date = new Date()) {
  return date.getHours() === 0 && date.getMinutes() < 5;
}

/** Guarda o selo no aparelho e, com sessão aberta, no perfil. Devolve true se for novo. */
export function unlockSeal(id: TaleId) {
  const current = readSeals();
  if (current.includes(id)) return false;
  const next = [...current, id];
  writeSeals(next);
  void syncSeals(next);
  return true;
}

export async function syncSeals(seals: TaleId[]) {
  if (!supabase) return;
  try {
    const {data} = await supabase.auth.getSession();
    if (data.session) await supabase.auth.updateUser({data: {apollux_contos: seals}});
  } catch { /* Sem rede: o aparelho guarda e sincroniza na próxima vez. */ }
}
