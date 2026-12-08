'use client';
import {useCallback, useEffect, useRef, useState} from 'react';

// Prévia sonora do Disco Voador: um loop lo-fi curto sintetizado no navegador (sem arquivo, sem direitos autorais).
const BPM = 84, BEAT = 60 / BPM, BAR = BEAT * 4;
// Am7 – Fmaj7 – Cmaj7 – G6, em Hz.
const CHORDS = [
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [130.81, 164.81, 196.0, 246.94],
  [196.0, 246.94, 293.66, 329.63],
];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];

type Engine = {ctx: AudioContext; master: GainNode; timer: number; bar: number; next: number};

function voice(ctx: AudioContext, out: AudioNode, freq: number, at: number, length: number, type: OscillatorType, peak: number) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + .02);
  gain.gain.exponentialRampToValueAtTime(.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at); osc.stop(at + length + .05);
}

function kick(ctx: AudioContext, out: AudioNode, at: number) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.frequency.setValueAtTime(120, at);
  osc.frequency.exponentialRampToValueAtTime(42, at + .18);
  gain.gain.setValueAtTime(.5, at);
  gain.gain.exponentialRampToValueAtTime(.0001, at + .3);
  osc.connect(gain).connect(out);
  osc.start(at); osc.stop(at + .32);
}

function scheduleBar(engine: Engine) {
  const {ctx, master} = engine, at = engine.next, chord = CHORDS[engine.bar % CHORDS.length];
  chord.forEach(freq => voice(ctx, master, freq, at, BAR * .95, 'triangle', .045));
  ARP.forEach((step, index) => voice(ctx, master, chord[step] * 2, at + index * BEAT / 2, BEAT * .9, 'sine', .05));
  [0, 2.5].forEach(beat => kick(ctx, master, at + beat * BEAT));
  engine.bar += 1; engine.next += BAR;
}

/** Liga/desliga a prévia. Para sozinha ao desmontar ou quando a aba fica oculta. */
export function usePreviewLoop() {
  const engine = useRef<Engine | null>(null);
  const [playing, setPlaying] = useState(false);

  const stop = useCallback(() => {
    const current = engine.current;
    if (!current) return;
    window.clearInterval(current.timer);
    const now = current.ctx.currentTime;
    current.master.gain.cancelScheduledValues(now);
    current.master.gain.setTargetAtTime(0, now, .08);
    const ctx = current.ctx;
    engine.current = null;
    window.setTimeout(() => void ctx.close().catch(() => {}), 400);
    setPlaying(false);
  }, []);

  const start = useCallback(async () => {
    if (engine.current) return;
    const Ctx = window.AudioContext ?? (window as typeof window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctx) return;
    try {
      const ctx = new Ctx();
      await ctx.resume();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 1800; filter.Q.value = .4;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(.8, ctx.currentTime + .4);
      master.connect(filter).connect(ctx.destination);
      const current: Engine = {ctx, master, timer: 0, bar: 0, next: ctx.currentTime + .05};
      // Agenda sempre um compasso à frente para não haver buracos.
      const tick = () => { while (current.next < ctx.currentTime + BAR) scheduleBar(current); };
      tick();
      current.timer = window.setInterval(tick, 250);
      engine.current = current;
      setPlaying(true);
    } catch { setPlaying(false); }
  }, []);

  const toggle = useCallback(() => { if (engine.current) stop(); else void start(); }, [start, stop]);

  useEffect(() => {
    const hidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); stop(); };
  }, [stop]);

  return {playing, toggle, stop};
}
