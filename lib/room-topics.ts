export type RoomTopic = 'music' | 'screen' | 'games' | 'talk';
export const roomTopics: {id: RoomTopic; name: string; agendaHint: string}[] = [
  {id: 'music', name: 'Música', agendaHint: 'Ex.: o álbum novo da Charli xcx'},
  {id: 'screen', name: 'Cinema & Séries', agendaHint: 'Ex.: final da temporada de Severance'},
  {id: 'games', name: 'Games', agendaHint: 'Ex.: primeira hora de GTA VI'},
  {id: 'talk', name: 'Papo livre', agendaHint: 'Ex.: o que você ouviu essa semana'},
];
const hints: [RoomTopic, RegExp][] = [
  ['music', /m[uú]sica|[aá]lbum|single|show|rap|funk|pop|rock|k-?pop|trap|spotify|playlist|feat|dj|beat/i],
  ['screen', /filme|cinema|s[ée]rie|temporada|epis[óo]dio|anime|netflix|oscar|trailer|marvel|dorama/i],
  ['games', /game|jogo|gamer|ps5|xbox|switch|nintendo|fps|rpg|valorant|minecraft|fortnite|lol\b|gta/i],
];
export function isRoomTopic(value: unknown): value is RoomTopic {
  return value === 'music' || value === 'screen' || value === 'games' || value === 'talk';
}
/** Usa o tema salvo; sem ele (banco antigo), deduz pelo nome da sala. */
export function roomTopic(room: {name: string; topic?: string | null}): RoomTopic {
  if (isRoomTopic(room.topic)) return room.topic;
  return hints.find(([, pattern]) => pattern.test(room.name))?.[0] ?? 'talk';
}
export function topicName(topic: RoomTopic) {
  return roomTopics.find(item => item.id === topic)!.name;
}
