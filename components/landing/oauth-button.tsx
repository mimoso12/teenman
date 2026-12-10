'use client';
import {useState} from 'react';
import {motion} from 'motion/react';
import {supabase} from '../../lib/supabase';

/** Logo oficial do Google ("G" em quatro cores). */
function GoogleLogo() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
  </svg>;
}

/** Logo oficial do Discord ("Clyde"), em branco sobre o botão escuro. */
function DiscordLogo() {
  return <svg width="20" height="20" viewBox="0 0 127.14 96.36" aria-hidden="true" focusable="false">
    <path fill="#fff" d="M107.7 8.07A105.15 105.15 0 0 0 81.47 0a72.06 72.06 0 0 0-3.36 6.83 97.68 97.68 0 0 0-29.11 0A72.37 72.37 0 0 0 45.64 0a105.89 105.89 0 0 0-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0 0 32.17 16.15 77.7 77.7 0 0 0 6.89-11.11 68.42 68.42 0 0 1-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0 0 64.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 0 1-10.87 5.19 77 77 0 0 0 6.89 11.1 105.25 105.25 0 0 0 32.19-16.14c2.64-27.38-4.51-51.11-18.9-72.15ZM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 66 53.89 53s-5.05 12.69-11.44 12.69Zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 66 96.12 53s-5.04 12.69-11.43 12.69Z"/>
  </svg>;
}

/** Logo oficial da Twitch ("Glitch"), em branco sobre o botão escuro. */
function TwitchLogo() {
  return <svg width="18" height="18" viewBox="0 0 2400 2800" aria-hidden="true" focusable="false">
    <path fill="#fff" d="M500 0 0 500v1800h600v500l500-500h400l900-900V0H500Zm1700 1300-400 400h-400l-350 350v-350H600V200h1600v1100Z"/>
    <path fill="#fff" d="M1700 550h200v600h-200zm-550 0h200v600h-200z"/>
  </svg>;
}

const providers = {
  google: {label: 'Google', Logo: GoogleLogo},
  discord: {label: 'Discord', Logo: DiscordLogo},
  twitch: {label: 'Twitch', Logo: TwitchLogo},
} as const;

/** "Continuar com Google/Discord/Twitch": OAuth do Supabase; a volta passa por /auth/callback, que monta o perfil e leva ao feed. */
export default function OAuthButton({provider, compact = false, disabled = false, onError}: {provider: keyof typeof providers; compact?: boolean; disabled?: boolean; onError: (message: string) => void}) {
  const [busy, setBusy] = useState(false);
  const {label, Logo} = providers[provider];
  async function start() {
    if (!supabase || busy) return;
    setBusy(true); onError('');
    try {
      const {error} = await supabase.auth.signInWithOAuth({provider, options: {redirectTo: `${window.location.origin}/auth/callback`}});
      if (error) {
        onError(/provider is not enabled|unsupported provider/i.test(error.message)
          ? `O login com ${label} ainda não está ativado no servidor. Ative o provedor ${label} no painel do Supabase.`
          : `Não foi possível abrir o login do ${label}. (${error.message})`);
        setBusy(false);
      }
      // Sem erro, o navegador já está saindo para o provedor: o botão fica em "Abrindo…".
    } catch { onError('Sem conexão no momento. Tente novamente.'); setBusy(false); }
  }
  return <motion.button type="button" className={`auth-oauth auth-${provider}`} whileTap={{scale: 0.98}} disabled={disabled || busy || !supabase} onClick={() => void start()} aria-label={`Continuar com ${label}`}>
    {/* Compacto (card de login): só o nome do provedor, para os três caberem numa linha. */}
    <Logo/>{busy ? (compact ? 'Abrindo…' : `Abrindo o ${label}…`) : compact ? label : `Continuar com ${label}`}
  </motion.button>;
}
