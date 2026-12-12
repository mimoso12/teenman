import {AudioLines, Clapperboard, Gamepad2, MessagesSquare, type LucideIcon} from 'lucide-react';
import type {RoomTopic} from '../lib/room-topics';

export const topicIcons: Record<RoomTopic, LucideIcon> = {music: AudioLines, screen: Clapperboard, games: Gamepad2, talk: MessagesSquare};

/** Avatar redondo com inicial por baixo: se a imagem falhar, a inicial aparece. */
export function RoomAvatar({name, src, className = 'rx-avatar'}: {name: string; src?: string | null; className?: string}) {
  return <span className={className} aria-hidden="true">
    {(name.trim()[0] || 'A').toUpperCase()}
    {src && <img src={src} alt="" loading="lazy" onError={event => {event.currentTarget.style.display = 'none';}}/>}
  </span>;
}

/** Rostos empilhados de quem está no palco, com o total escrito para leitores de tela. */
export function AvatarStack({people, count, label}: {people: {name: string; avatar: string | null}[]; count: number; label: string}) {
  const shown = people.slice(0, 4), rest = Math.max(0, count - shown.length);
  return <span className="rx-stack" role="img" aria-label={label}>
    {shown.map((person, index) => <RoomAvatar key={index} name={person.name} src={person.avatar}/>)}
    {rest > 0 && <span className="rx-avatar rx-avatar-more" aria-hidden="true">+{rest}</span>}
  </span>;
}
