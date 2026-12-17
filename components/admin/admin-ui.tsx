'use client';
import {useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {motion, useReducedMotion} from 'motion/react';
import {DAY, dueState, formatLeft, type DueTone} from '../../lib/admin/rules';

export type Result = {ok: boolean; message?: string; [key: string]: unknown};

/**
 * Chama /api/admin/* sem nunca lançar. A rota só devolve detalhe técnico para a equipe;
 * se a resposta vier fora do formato (HTML de erro, timeout), mostra status e trecho exatos.
 */
export async function callAdmin(url: string, init?: RequestInit): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(url, {cache: 'no-store', ...init});
  } catch (error) {
    return {ok: false, message: `Sem resposta do servidor (${error instanceof Error ? error.message : String(error)}). Confira a conexão e tente de novo.`};
  }
  const text = await response.text().catch(() => '');
  try {
    const parsed = JSON.parse(text) as Result;
    if (parsed && typeof parsed === 'object' && 'ok' in parsed) return parsed;
  } catch { /* corpo não é JSON */ }
  const snippet = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  return {ok: false, message: `HTTP ${response.status} ${response.statusText}${snippet ? `: ${snippet}` : ''}`};
}
export const postAdmin = (url: string, body: Record<string, unknown>) =>
  callAdmin(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

/** POST para /api/admin/*, mostra o retorno e atualiza os dados do servidor. */
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);
  async function run(url: string, body: Record<string, unknown>): Promise<Result> {
    setBusy(true); setMsg(null);
    const result = await postAdmin(url, body);
    setBusy(false);
    setMsg({ok: result.ok, text: result.message || (result.ok ? 'Feito.' : 'A ação não foi aplicada.')});
    if (result.ok) router.refresh();
    return result;
  }
  return {busy, msg, run, setMsg};
}

export function Feedback({msg}: {msg: {ok: boolean; text: string} | null}) {
  if (!msg) return null;
  // Erros mostram o texto técnico exato vindo da rota (só equipe recebe esse texto).
  return <p className={`adm-feedback ${msg.ok ? 'is-ok' : 'is-err adm-feedback-tech'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>;
}

export const when = (value: string | null | undefined, withTime = true) => value
  ? new Date(value).toLocaleString('pt-BR', withTime ? {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'} : {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo'})
  : '—';

/** Relógio compartilhado: atualiza a cada segundo (ou a cada minuto com movimento reduzido). */
function useNow(step = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), step); return () => clearInterval(timer); }, [step]);
  return now;
}

export function Countdown({dueAt, totalMs, done = false}: {dueAt: string; totalMs: number; done?: boolean}) {
  const now = useNow(done ? 60_000 : 1000);
  const state = dueState(dueAt, totalMs, now, done);
  return <span className={`adm-due tone-${state.tone}`}>
    {done ? 'Respondido' : formatLeft(state.left)}
  </span>;
}

export function DueBar({dueAt, startAt, done = false}: {dueAt: string; startAt: string; done?: boolean}) {
  const now = useNow(30_000);
  const total = Math.max(1, Date.parse(dueAt) - Date.parse(startAt));
  const state = dueState(dueAt, total, now, done);
  return <span className={`adm-bar tone-${state.tone}`} aria-hidden="true"><span style={{transform: `scaleX(${state.used})`}}/></span>;
}

export type RailItem = {id: string; kind: 'appeal' | 'lgpd' | 'anpd'; title: string; due_at: string; start_at: string; href: string};
const KIND: Record<RailItem['kind'], string> = {appeal: 'Contestação', lgpd: 'Titular LGPD', anpd: 'ANPD'};

/** Régua de prazos legais: cada pedido é uma barra que se consome até o vencimento. */
export function DeadlineRail({items}: {items: RailItem[]}) {
  const reduce = useReducedMotion();
  const now = useNow(1000);
  if (!items.length) return <div className="adm-rail is-empty"><p>Nenhum prazo legal correndo. Contestações, pedidos LGPD e incidentes aparecem aqui assim que forem registrados.</p></div>;
  return <ol className="adm-rail" aria-label="Prazos legais em andamento">
    {items.map((item, index) => {
      const total = Math.max(1, Date.parse(item.due_at) - Date.parse(item.start_at));
      const state = dueState(item.due_at, total, now);
      return <motion.li key={item.id} initial={reduce ? false : {opacity: 0, x: -12}} animate={{opacity: 1, x: 0}} transition={{delay: reduce ? 0 : index * 0.04, duration: 0.3}}>
        <Link href={item.href} className={`adm-rail-item tone-${state.tone}`}>
          <span className="adm-rail-kind">{KIND[item.kind]}</span>
          <span className="adm-rail-title">{item.title}</span>
          <span className="adm-rail-track" aria-hidden="true"><motion.span initial={reduce ? false : {scaleX: 0}} animate={{scaleX: state.used}} transition={{duration: reduce ? 0 : 0.8, ease: [0.22, 1, 0.36, 1]}}/></span>
          <span className="adm-rail-left">{formatLeft(state.left)}</span>
        </Link>
      </motion.li>;
    })}
  </ol>;
}

export function Tone({tone, children}: {tone: DueTone | 'lime' | 'muted' | 'danger' | 'warn'; children: React.ReactNode}) {
  return <span className={`adm-tag tone-${tone}`}>{children}</span>;
}

export function Empty({children}: {children: React.ReactNode}) {
  return <div className="adm-empty">{children}</div>;
}

/** Atualiza os dados do painel a cada 30 s enquanto a aba está visível. */
export function LiveRefresh() {
  const router = useRouter();
  const [stamp, setStamp] = useState(() => Date.now());
  const now = useNow(5000);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') { router.refresh(); setStamp(Date.now()); } };
    const timer = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [router]);
  const ago = Math.max(0, Math.round((now - stamp) / 1000));
  return <span className="adm-live" aria-live="off"><i aria-hidden="true"/>Atualizado {ago < 5 ? 'agora' : `há ${ago}s`}</span>;
}

export const WINDOW = {appeal: 15 * DAY, lgpd: 15 * DAY, deletion: 30 * DAY};
