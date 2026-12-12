'use client';
import {useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import type {User} from '@supabase/supabase-js';
import Rooms, {type Room} from './rooms';
export default function RoomsScreen({user}: {user: User}) {
  const roomParam = useSearchParams().get('room');
  const requestedRoom = roomParam && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(roomParam) ? roomParam : null;
  const [activeRoom, setActiveRoom] = useState<string | null>(requestedRoom), [, setRooms] = useState<Room[]>([]);
  useEffect(() => {setActiveRoom(requestedRoom);}, [requestedRoom]);
  return <main className="social-main rx-main"><Rooms user={user} activeRoom={activeRoom} setActiveRoom={setActiveRoom} onRooms={setRooms}/></main>;
}
