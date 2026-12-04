'use client';
import {useEffect} from 'react';
import {supabase} from '../lib/supabase';
import {applyPendingProfile} from '../lib/pending-profile';

/** Conclui o perfil escolhido no cadastro quando a conta confirmada entra pela primeira vez. */
export default function PendingProfileSync() {
  useEffect(() => {
    if (!supabase) return;
    let running = false;
    const run = (user: Parameters<typeof applyPendingProfile>[1] | null | undefined) => {
      if (!user || running) return;
      running = true;
      void applyPendingProfile(supabase!, user).finally(() => { running = false; });
    };
    void supabase.auth.getSession().then(({data}) => run(data.session?.user));
    const {data} = supabase.auth.onAuthStateChange((event, session) => { if (event === 'SIGNED_IN') run(session?.user); });
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
