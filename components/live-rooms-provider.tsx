'use client';

import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';

export type ActiveRoom = {id: string; name: string; count: number; people?: {name: string; avatar: string | null}[]};
type LiveRooms = {rooms: ActiveRoom[]; status: 'loading' | 'ready' | 'unavailable'};
const initial: LiveRooms = {rooms: [], status: 'loading'};
const LiveRoomsContext = createContext(initial);

export function useLiveRooms() {
  return useContext(LiveRoomsContext);
}

export default function LiveRoomsProvider({userId, children}: {userId?: string; children: ReactNode}) {
  const [live, setLive] = useState(initial);

  useEffect(() => {
    setLive(initial);
    if (!userId) return;

    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (document.hidden || controller.signal.aborted || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/feed/live', {signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])});
        if (!response.ok) throw new Error('Salas indisponíveis');
        const data: {rooms: ActiveRoom[]} = await response.json();
        if (!controller.signal.aborted) setLive({rooms: data.rooms, status: 'ready'});
      } catch {
        if (!controller.signal.aborted) setLive({rooms: [], status: 'unavailable'});
      } finally {
        pending = false;
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId]);

  return <LiveRoomsContext.Provider value={userId ? live : initial}>{children}</LiveRoomsContext.Provider>;
}
