// Trilhas originais, compostas e tocadas ao vivo em Web Audio: nada de arquivo, nada de rede.
// Cada conto tem seu sequenciador, seus instrumentos sintetizados e um salão de reverberação.
import type {TaleId} from '../../../lib/fairy-tales';

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type Kit = {ctx: AudioContext; dry: AudioNode; wet: AudioNode; noise: AudioBuffer};
type Note = [step: number, midi: number, len: number];

function room(ctx: AudioContext, seconds = 2.8, decay = 2.6) {
  const rate = ctx.sampleRate, length = Math.floor(rate * seconds), ir = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) { const data = ir.getChannelData(ch); for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay); }
  const convolver = ctx.createConvolver(); convolver.buffer = ir; return convolver;
}

function noiseBuffer(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function voice(k: Kit, t: number, send = .35) {
  const amp = k.ctx.createGain(), wet = k.ctx.createGain();
  amp.gain.value = 0; wet.gain.value = send; amp.connect(k.dry); amp.connect(wet).connect(k.wet);
  return amp;
}

function osc(k: Kit, type: OscillatorType, freq: number, t: number, end: number, dest: AudioNode, detune = 0) {
  const o = k.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
  o.connect(dest); o.start(t); o.stop(end + .05); return o;
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
}

// Instrumentos ------------------------------------------------------------------------------

const harp = (k: Kit, t: number, m: number, v = .5) => { const g = voice(k, t, .45); env(g, t, .09 * v, .004, 1.9); osc(k, 'triangle', hz(m), t, t + 2, g); const h = k.ctx.createGain(); h.gain.value = .25; h.connect(g); osc(k, 'sine', hz(m) * 2, t, t + 1, h); };
const celesta = (k: Kit, t: number, m: number, v = .5, send = .5) => { const g = voice(k, t, send); env(g, t, .07 * v, .002, 1.3); osc(k, 'sine', hz(m), t, t + 1.4, g); const h = k.ctx.createGain(); env(h, t, .35, .001, .35); h.connect(g); osc(k, 'sine', hz(m) * 4, t, t + .5, h); };
const musicBox = (k: Kit, t: number, m: number, v = .5) => { const g = voice(k, t, .55); env(g, t, .06 * v, .001, .9); osc(k, 'sine', hz(m), t, t + 1, g); const h = k.ctx.createGain(); env(h, t, .5, .001, .18); h.connect(g); osc(k, 'triangle', hz(m) * 3, t, t + .3, h); };
const piano = (k: Kit, t: number, m: number, v = .5, len = 2.6) => {
  const g = voice(k, t, .4), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + len); lp.connect(g);
  env(g, t, .1 * v, .003, len); osc(k, 'triangle', hz(m), t, t + len, lp); const h = k.ctx.createGain(); h.gain.value = .3; h.connect(lp); osc(k, 'sine', hz(m) * 2, t, t + len, h, 3);
};
function strings(k: Kit, t: number, m: number, dur: number, v = .5, tremolo = 0) {
  const g = voice(k, t, .5), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.connect(g);
  const attack = Math.min(.35, dur * .4);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035 * v, t + attack); g.gain.setValueAtTime(.035 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .5);
  const vib = k.ctx.createOscillator(), depth = k.ctx.createGain(); vib.frequency.value = 5.2; depth.gain.value = 5; vib.connect(depth);
  [-7, 7].forEach(d => { const o = osc(k, 'sawtooth', hz(m), t, t + dur + .5, lp, d); depth.connect(o.detune); });
  vib.start(t); vib.stop(t + dur + .6);
  if (tremolo) { const lfo = k.ctx.createOscillator(), amt = k.ctx.createGain(); lfo.frequency.value = tremolo; amt.gain.value = .02 * v; lfo.connect(amt).connect(g.gain); lfo.start(t); lfo.stop(t + dur + .5); }
}
const pizz = (k: Kit, t: number, m: number, v = .5) => { const g = voice(k, t, .3), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g); env(g, t, .12 * v, .004, .45); osc(k, 'sawtooth', hz(m), t, t + .5, lp); };
const brass = (k: Kit, t: number, m: number, dur: number, v = .5) => {
  const g = voice(k, t, .35), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; lp.connect(g);
  lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2400, t + .06); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 * v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .2);
  [-5, 5].forEach(d => osc(k, 'sawtooth', hz(m), t, t + dur + .2, lp, d));
};
const lute = (k: Kit, t: number, m: number, v = .5) => {
  const g = voice(k, t, .35), bp = k.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hz(m) * 2.2; bp.Q.value = 2.5; bp.connect(g);
  env(g, t, .22 * v, .002, .55); osc(k, 'sawtooth', hz(m), t, t + .6, bp); osc(k, 'sawtooth', hz(m), t, t + .6, bp, 9);
};
function flute(k: Kit, t: number, m: number, dur: number, v = .5) {
  const g = voice(k, t, .55);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 * v, t + .09); g.gain.setValueAtTime(.05 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .25);
  const o = osc(k, 'sine', hz(m), t, t + dur + .3, g), vib = k.ctx.createOscillator(), depth = k.ctx.createGain();
  vib.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(14, t + Math.min(.5, dur)); vib.connect(depth).connect(o.detune); vib.start(t); vib.stop(t + dur + .3);
  const breath = k.ctx.createBufferSource(), bp = k.ctx.createBiquadFilter(), bg = k.ctx.createGain(); breath.buffer = k.noise; bp.type = 'bandpass'; bp.frequency.value = hz(m) * 2; bp.Q.value = 8; bg.gain.value = .5;
  breath.connect(bp).connect(bg).connect(g); breath.start(t, Math.random()); breath.stop(t + dur + .3);
}
const bell = (k: Kit, t: number, m: number, v = .5) => { [1, 2, 2.76, 4.07, 5.43].forEach((r, i) => { const g = voice(k, t, .6); env(g, t, .05 * v / (i * .7 + 1), .002, 4.5 - i * .6); osc(k, 'sine', hz(m) * r, t, t + 4.6, g); }); };
const drum = (k: Kit, t: number, f = 90, v = .6, len = .45) => { const g = voice(k, t, .2); env(g, t, .5 * v, .003, len); const o = osc(k, 'sine', f, t, t + len, g); o.frequency.exponentialRampToValueAtTime(f * .4, t + len * .6); };
const hit = (k: Kit, t: number, freq: number, v = .5, len = .12, q = 1) => { const src = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = voice(k, t, .25); src.buffer = k.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; src.connect(f).connect(g); env(g, t, .35 * v, .002, len); src.start(t, Math.random()); src.stop(t + len + .05); };
const tick = (k: Kit, t: number, high: boolean, v = .5) => { const g = voice(k, t, .15), hp = k.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200; hp.connect(g); env(g, t, .12 * v, .001, .035); osc(k, 'square', high ? 2200 : 1550, t, t + .05, hp); };

function drone(k: Kit, notes: number[], level = .03) {
  const g = k.ctx.createGain(), lp = k.ctx.createBiquadFilter(), lfo = k.ctx.createOscillator(), amt = k.ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 480; lfo.frequency.value = .07; amt.gain.value = 220; lfo.connect(amt).connect(lp.frequency);
  g.gain.setValueAtTime(.0001, k.ctx.currentTime); g.gain.exponentialRampToValueAtTime(level, k.ctx.currentTime + 3);
  lp.connect(g); g.connect(k.dry); const send = k.ctx.createGain(); send.gain.value = .4; g.connect(send).connect(k.wet);
  const oscs = notes.flatMap(m => [-6, 6].map(d => { const o = k.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(lp); o.start(); return o; }));
  lfo.start();
  return () => { oscs.forEach(o => o.stop()); lfo.stop(); };
}
function breeze(k: Kit, level = .02) {
  const src = k.ctx.createBufferSource(), bp = k.ctx.createBiquadFilter(), g = k.ctx.createGain(), lfo = k.ctx.createOscillator(), amt = k.ctx.createGain();
  src.buffer = k.noise; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = .8;
  lfo.frequency.value = .11; amt.gain.value = 450; lfo.connect(amt).connect(bp.frequency); g.gain.value = level;
  src.connect(bp).connect(g).connect(k.wet); src.start(); lfo.start();
  return () => { src.stop(); lfo.stop(); };
}

// Sequenciador com antecipação: agenda notas ~150 ms à frente, imune ao jitter do setInterval.
function sequence(ctx: AudioContext, stepSeconds: (step: number) => number, onStep: (step: number, time: number, dur: number) => void) {
  let step = 0, next = ctx.currentTime + .1;
  const id = window.setInterval(() => {
    if (next < ctx.currentTime - .2) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .15) { const d = stepSeconds(step); onStep(step, next, d); next += d; step++; }
  }, 25);
  return () => window.clearInterval(id);
}

function melodyAt(bars: Note[][], bar: number, inBar: number) { return bars[bar % bars.length].filter(n => n[0] === inBar); }

type Composer = (k: Kit) => () => void;

// Flying — Terra do Nunca: harpa em arpejos, cordas largas e celesta cantando a melodia.
const flying: Composer = k => {
  const chords = [[50, 57, 62, 66, 69, 74], [47, 54, 59, 62, 66, 71], [43, 50, 55, 59, 62, 67], [45, 52, 57, 61, 64, 69], [50, 57, 62, 66, 69, 74], [43, 50, 55, 59, 62, 67], [40, 47, 52, 55, 59, 64], [45, 52, 57, 61, 64, 69]];
  const melody: Note[][] = [[[0, 81, 3], [3, 86, 3]], [[0, 85, 2], [2, 83, 1], [3, 78, 3]], [[0, 79, 2], [2, 83, 1], [3, 86, 3]], [[0, 88, 4], [4, 85, 2]], [[0, 90, 3], [3, 88, 1], [4, 86, 2]], [[0, 83, 3], [3, 86, 2], [5, 91, 1]], [[0, 91, 2], [2, 90, 1], [3, 88, 3]], [[0, 81, 2], [2, 85, 2], [4, 88, 2]]];
  const order = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3];
  return sequence(k.ctx, () => 60 / 198, (s, t, d) => {
    const bar = Math.floor(s / 6), inBar = s % 6, chord = chords[bar % 8], cycle = Math.floor(bar / 8);
    harp(k, t, chord[order[(s % 12)] % 6] + (s % 12 >= 6 ? 12 : 0), .55);
    if (inBar === 0) { chord.slice(0, 3).forEach(m => strings(k, t, m, d * 6, .7)); if (bar % 8 === 0) for (let i = 0; i < 8; i++) celesta(k, t + i * .05, 86 + [0, 2, 4, 7, 9, 12, 14, 16][i], .3); }
    melodyAt(melody, bar, inBar).forEach(([, m, len]) => { celesta(k, t, m, .9); if (cycle % 2) strings(k, t, m - 12, d * len, .45); });
  });
};

// Jolly Roger — Duelo nas Ondas: tambores de guerra, cordas em ostinato, metais e o relógio do crocodilo.
const jollyRoger: Composer = k => {
  const roots = [38, 38, 34, 33, 31, 38, 34, 33];
  const triads = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64], [55, 58, 62], [62, 65, 69], [58, 62, 65], [57, 61, 64]];
  const melody: Note[][] = [[[0, 74, 2], [2, 69, 2], [4, 74, 1], [5, 76, 1], [6, 77, 2]], [[0, 76, 2], [2, 74, 2], [4, 73, 4]], [[0, 74, 2], [2, 77, 2], [4, 82, 3], [7, 81, 1]], [[0, 79, 2], [2, 77, 2], [4, 76, 4]], [[0, 79, 2], [2, 82, 2], [4, 86, 2], [6, 84, 2]], [[0, 81, 4], [4, 77, 2], [6, 74, 2]], [[0, 77, 2], [2, 76, 2], [4, 74, 2], [6, 76, 2]], [[0, 73, 4], [4, 69, 4]]];
  const ostinato = [0, 0, 12, 0, 0, 0, 12, 7];
  return sequence(k.ctx, () => 60 / 138 / 2, (s, t, d) => {
    const bar = Math.floor(s / 8), inBar = s % 8, root = roots[bar % 8];
    pizz(k, t, root + ostinato[inBar], inBar % 4 === 0 ? .9 : .55);
    if (inBar === 0 || inBar === 4) drum(k, t, 64, .9, .6);
    if (inBar === 6 || inBar === 7) drum(k, t, inBar === 6 ? 150 : 120, .5, .25);
    if (inBar === 2 || inBar === 6) hit(k, t, 2200, .5, .14, .7);
    if (inBar % 2 === 0) tick(k, t, inBar % 4 === 0, .9);
    if (inBar === 0) { triads[bar % 8].forEach(m => { brass(k, t, m - 12, d * 1.6, .8); strings(k, t, m, d * 8, .45, 11); }); }
    if (bar % 16 >= 8) melodyAt(melody, bar, inBar).forEach(([, m, len]) => brass(k, t, m - 12, d * len * .9, .7));
    else melodyAt(melody, bar, inBar).forEach(([, m, len]) => strings(k, t, m, d * len, .8));
  });
};

// Toca do Coelho — Tic-Tac: celesta em tons inteiros, eco longo e um relógio que não para de acelerar.
const rabbitHole: Composer = k => {
  const echo = k.ctx.createDelay(2), fb = k.ctx.createGain(), echoOut = k.ctx.createGain();
  echo.delayTime.value = .42; fb.gain.value = .58; echoOut.gain.value = .6; echo.connect(fb).connect(echo); echo.connect(echoOut).connect(k.wet);
  const echoKit: Kit = {...k, wet: echo};
  const scale = [64, 66, 68, 70, 72, 74, 76, 78, 80];
  let seed = 7, walk = 4; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tempo = (s: number) => { const bar = Math.floor(s / 8) % 40; return 84 + bar * 2.1; };
  return sequence(k.ctx, s => 60 / tempo(s) / 2, (s, t, d) => {
    const bar = Math.floor(s / 8), inBar = s % 8;
    if (inBar % 2 === 0) tick(k, t, inBar % 4 === 0, .8);
    if (inBar === 0) { harp(k, t, bar % 2 ? 36 : 40, .9); celesta(k, t, 88, .4); }
    if ([1, 0, 1, 1, 0, 1, 0, 1][inBar] && rnd() > .15) { walk = Math.max(0, Math.min(scale.length - 1, walk + Math.round(rnd() * 4 - 2))); celesta(echoKit, t, scale[walk], .7, .9); }
    if (inBar === 0 && bar % 2 === 0) [52, 56, 60].forEach(m => strings(k, t, m, d * 14, .55));
    if (bar % 40 === 39 && inBar === 7) bell(k, t, 76, .8);
  });
};

// Valsa de Cristal: caixinha de música em 3/4 e os sinos da meia-noite.
const crystalWaltz: Composer = k => {
  const chords = [[43, 59, 62, 67], [40, 55, 59, 64], [36, 52, 55, 60], [38, 54, 57, 60], [43, 59, 62, 67], [47, 54, 59, 62], [36, 52, 55, 60], [38, 54, 57, 62]];
  const melody: Note[][] = [[[0, 83, 1], [1, 86, 1], [2, 91, 1]], [[0, 90, 2], [2, 88, 1]], [[0, 91, 1], [1, 88, 1], [2, 84, 1]], [[0, 86, 2], [2, 81, 1]], [[0, 83, 1], [1, 86, 1], [2, 91, 1]], [[0, 90, 2], [2, 86, 1]], [[0, 88, 1], [1, 91, 1], [2, 88, 1]], [[0, 86, 3]]];
  let struck = 0;
  return sequence(k.ctx, () => 60 / 150, (s, t, d) => {
    const bar = Math.floor(s / 3), inBar = s % 3, chord = chords[bar % 8];
    if (s < 9 && inBar === 0) { bell(k, t, 55, .9); struck++; }
    if (inBar === 0) { pizz(k, t, chord[0], .7); chord.slice(1).forEach(m => strings(k, t, m, d * 3, .35)); }
    else chord.slice(1).forEach(m => musicBox(k, t, m + 12, .25));
    melodyAt(melody, bar, inBar).forEach(([, m]) => musicBox(k, t, m, .9));
    if (bar % 16 === 15 && inBar === 2) bell(k, t + d, 67, .6);
    void struck;
  });
};

// Pétalas ao Luar: piano melancólico com cordas românticas entrando na segunda volta.
const moonPetals: Composer = k => {
  const chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [36, 43, 48, 52, 55], [43, 50, 55, 59, 62], [38, 45, 50, 53, 57], [45, 52, 57, 60, 64], [40, 47, 52, 56, 59], [45, 52, 57, 60, 64]];
  const melody: Note[][] = [[[0, 76, 3], [3, 72, 1], [4, 71, 2], [6, 69, 2]], [[0, 69, 2], [2, 72, 2], [4, 77, 4]], [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 67, 2]], [[0, 71, 4], [4, 74, 2], [6, 79, 2]], [[0, 77, 3], [3, 76, 1], [4, 74, 2], [6, 69, 2]], [[0, 72, 2], [2, 76, 2], [4, 81, 4]], [[0, 80, 3], [3, 76, 1], [4, 74, 2], [6, 71, 2]], [[0, 69, 8]]];
  const arp = [0, 1, 2, 3, 4, 3, 2, 1];
  return sequence(k.ctx, () => 60 / 68 / 2, (s, t, d) => {
    const bar = Math.floor(s / 8), inBar = s % 8, chord = chords[bar % 8];
    piano(k, t, chord[arp[inBar]], inBar === 0 ? .55 : .35, 2.2);
    melodyAt(melody, bar, inBar).forEach(([, m, len]) => piano(k, t, m, .85, Math.max(1.6, d * len * 1.4)));
    if (inBar === 0 && bar >= 8) chord.slice(2).forEach(m => strings(k, t, m + 12, d * 8, .4));
  });
};

// Noites da Arábia: escala Hijaz em Ré, alaúde, flauta ornamentada, darbuka e brisa estelar.
const arabianNights: Composer = k => {
  const stopDrone = drone(k, [38, 45], .022), stopBreeze = breeze(k, .025);
  const oud = [50, 51, 54, 55, 57, 55, 54, 51];
  const melody: Note[][] = [[[0, 81, 3], [3, 82, 1], [4, 81, 2], [6, 79, 2]], [[0, 78, 3], [3, 79, 1], [4, 78, 2], [6, 75, 2]], [[0, 74, 6], [6, 75, 1], [7, 78, 1]], [[0, 79, 2], [2, 81, 2], [4, 82, 2], [6, 84, 2]], [[0, 86, 4], [4, 84, 2], [6, 82, 2]], [[0, 81, 3], [3, 82, 1], [4, 79, 2], [6, 78, 2]], [[0, 75, 2], [2, 78, 2], [4, 79, 2], [6, 78, 2]], [[0, 74, 8]]];
  const stars = [86, 88, 90, 93, 98];
  const stopSeq = sequence(k.ctx, () => 60 / 92 / 2, (s, t, d) => {
    const bar = Math.floor(s / 8), inBar = s % 8;
    if (inBar === 0 || inBar === 4) drum(k, t, 95, .7, .3);
    if ([1, 3, 6].includes(inBar)) hit(k, t, 3200, .6, .06, 2);
    if ([0, 2, 3, 5, 6].includes(inBar)) lute(k, t, oud[(s + bar) % 8], inBar === 0 ? .9 : .6);
    if (bar >= 2) melodyAt(melody, bar, inBar).forEach(([, m, len]) => { if (len >= 2) flute(k, t, m + 1, .06, .4); flute(k, t + (len >= 2 ? .07 : 0), m, d * len - .07, .8); });
    if (inBar === 4 && s % 24 === 4) celesta(k, t, stars[bar % stars.length], .35, .9);
  });
  return () => { stopSeq(); stopDrone(); stopBreeze(); };
};

// Shine — O Legado: abertura de cinema (cordas, metais, tímpanos), build com riser e um drop
// progressive house com supersaws bombeados no sidechain. Melodia original, feita para a Apollux.
/** Relógio da trilha para a cena sincronizar a luz com o som (kick, seção). */
export const pulse = {section: 'intro' as 'intro' | 'build' | 'drop' | 'break', kickAt: -1e9, dropAt: -1e9};

const supersaw = (k: Kit, t: number, m: number, dur: number, v = .5, cutoff = 3200) => {
  const g = voice(k, t, .4), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = .7; lp.connect(g);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.022 * v, t + .02); g.gain.setValueAtTime(.022 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .18);
  [-24, -11, 0, 11, 24].forEach(d => osc(k, 'sawtooth', hz(m), t, t + dur + .2, lp, d));
};
const pluck = (k: Kit, t: number, m: number, v = .5, open = 1) => {
  const g = voice(k, t, .45), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4; lp.connect(g);
  lp.frequency.setValueAtTime(600 + 5200 * open, t); lp.frequency.exponentialRampToValueAtTime(380, t + .32);
  env(g, t, .09 * v, .003, .42); osc(k, 'sawtooth', hz(m), t, t + .45, lp, -6); osc(k, 'square', hz(m), t, t + .45, lp, 6);
};
const lead = (k: Kit, t: number, m: number, dur: number, v = .5) => {
  const g = voice(k, t, .5), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(1800, t + dur + .1); lp.connect(g);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 * v, t + .012); g.gain.exponentialRampToValueAtTime(.022 * v, t + .18); g.gain.setValueAtTime(.022 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .22);
  [-9, 9].forEach(d => osc(k, 'sawtooth', hz(m), t, t + dur + .25, lp, d)); osc(k, 'square', hz(m + 12), t, t + dur + .25, lp);
};
const kick = (k: Kit, t: number, v = 1) => { const g = k.ctx.createGain(); g.connect(k.dry); env(g, t, .85 * v, .002, .32); const o = osc(k, 'sine', 150, t, t + .35, g); o.frequency.exponentialRampToValueAtTime(42, t + .12); hit(k, t, 4000, .25 * v, .015, .5); };
const clap = (k: Kit, t: number, v = .6) => { [0, .011, .023].forEach(o => hit(k, t + o, 1500, v * .7, .06, 1.2)); hit(k, t + .03, 1300, v, .18, .9); };
const hat = (k: Kit, t: number, v = .4, open = false) => { const src = k.ctx.createBufferSource(), hp = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); src.buffer = k.noise; hp.type = 'highpass'; hp.frequency.value = 8000; g.connect(k.dry); src.connect(hp).connect(g); env(g, t, .14 * v, .001, open ? .22 : .045); src.start(t, Math.random()); src.stop(t + .3); };
const sub = (k: Kit, t: number, m: number, dur: number, v = .7) => { const g = k.ctx.createGain(), lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(g); g.connect(k.dry); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16 * v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); osc(k, 'sawtooth', hz(m), t, t + dur, lp); osc(k, 'sine', hz(m - 12), t, t + dur, lp); };
function riser(k: Kit, t: number, dur: number) {
  const src = k.ctx.createBufferSource(), bp = k.ctx.createBiquadFilter(), g = voice(k, t, .5);
  src.buffer = k.noise; src.loop = true; bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(9000, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .08);
  src.connect(bp).connect(g); src.start(t); src.stop(t + dur + .1);
}

const shineLegacy: Composer = k => {
  pulse.section = 'intro'; pulse.kickAt = pulse.dropAt = -1e9;
  // Sidechain: tudo que é harmonia passa por um ganho que afunda a cada kick.
  const pumpDry = k.ctx.createGain(), pumpWet = k.ctx.createGain(); pumpDry.connect(k.dry); pumpWet.connect(k.wet);
  const pumped: Kit = {...k, dry: pumpDry, wet: pumpWet};
  const pump = (t: number) => [pumpDry, pumpWet].forEach(g => { g.gain.setValueAtTime(.18, t); g.gain.linearRampToValueAtTime(1, t + .22); });
  const echo = k.ctx.createDelay(1), fb = k.ctx.createGain(), send = k.ctx.createGain();
  echo.delayTime.value = 60 / 128 * .75; fb.gain.value = .38; send.gain.value = .5; echo.connect(fb).connect(echo); echo.connect(send).connect(k.wet);
  const echoed: Kit = {...k, wet: echo};

  // Ré maior, I–V–vi–IV, e uma melodia que sobe como quem ergue a espada.
  const chords = [[62, 66, 69], [61, 64, 69], [62, 66, 71], [62, 67, 71]], roots = [38, 33, 35, 31];
  const melody: Note[][] = [
    [[0, 78, 3], [3, 81, 3], [6, 86, 4], [10, 85, 2], [12, 81, 4]],
    [[0, 76, 3], [3, 81, 3], [6, 85, 6], [12, 83, 2], [14, 81, 2]],
    [[0, 78, 3], [3, 83, 3], [6, 86, 3], [9, 88, 3], [12, 86, 4]],
    [[0, 83, 2], [2, 81, 2], [4, 79, 2], [6, 78, 4], [10, 76, 2], [12, 74, 4]],
  ];
  const arp = [0, 1, 2, 1, 0, 2, 1, 2];
  const at = (t: number, run: () => void) => { window.setTimeout(run, Math.max(0, (t - k.ctx.currentTime) * 1000)); };
  // Mapa: 8 compassos de abertura, 4 de build, 16 de drop, 8 de respiro; depois volta ao build.
  const sectionOf = (raw: number) => { const b = raw < 36 ? raw : 8 + ((raw - 8) % 28); return {b, name: b < 8 ? 'intro' : b < 12 ? 'build' : b < 28 ? 'drop' : 'break'} as const; };

  return sequence(k.ctx, () => 60 / 128 / 4, (s, t, d) => {
    const {b, name} = sectionOf(Math.floor(s / 16)), step = s % 16, ci = b % 4, chord = chords[ci], root = roots[ci];
    if (step === 0) at(t, () => { if (name === 'drop' && pulse.section !== 'drop') pulse.dropAt = performance.now(); pulse.section = name; });

    if (name === 'intro') {
      if (step === 0) {
        chord.forEach(m => strings(k, t, m - 12, d * 16, .9)); strings(k, t, root, d * 16, .8);
        brass(k, t, root + 12, d * 6, b >= 4 ? .9 : .6); drum(k, t, 55, 1, 1.1);
        if (b === 0) for (let i = 0; i < 6; i++) celesta(k, t + i * .07, 86 + [0, 4, 7, 12, 16, 19][i], .3);
      }
      if (step === 8) drum(k, t, 48, .6, .8);
      if (b >= 4) melodyAt(melody, b, step).forEach(([, m, len]) => brass(k, t, m - 12, d * len * .95, .75));
      if (b === 7 && step >= 8) drum(k, t, 60 + step, .3 + step * .03, .2);
      return;
    }
    if (name === 'build') {
      const bi = b - 8, every = bi < 2 ? 4 : bi < 3 ? 2 : 1;
      if (bi === 0 && step === 0) riser(k, t, d * 16 * 4 - d * 4);
      if (!(b === 11 && step >= 12) && step % every === 0) hit(k, t, 1800, .25 + (bi * 16 + step) / 64 * .55, .09, 1);
      if (!(b === 11 && step >= 12)) pluck(echoed, t, chord[arp[step % 8]] + (step % 8 >= 4 ? 12 : 0), .7, (bi * 16 + step) / 64);
      if (step === 0) chord.forEach(m => strings(k, t, m, d * 16, .5));
      return;
    }
    if (name === 'drop') {
      if (step % 4 === 0) { kick(k, t); pump(t); at(t, () => { pulse.kickAt = performance.now(); }); }
      if (step === 4 || step === 12) clap(k, t);
      if (step % 4 === 2) hat(k, t, .8, true); else if (step % 2 === 1) hat(k, t, .35);
      if (step % 4 === 2) sub(k, t, root, d * 1.8);
      if (step === 0) { chord.forEach(m => supersaw(pumped, t, m, d * 15.5, .9)); supersaw(pumped, t, chord[0] + 12, d * 15.5, .5); if (b === 12) { hit(k, t, 3000, .9, 1.2, .3); drum(k, t, 50, 1, 1.4); } }
      melodyAt(melody, b, step).forEach(([, m, len]) => { lead(echoed, t, m, d * len * .9, .9); pluck(k, t, m + 12, .35); });
      return;
    }
    // Respiro: o tema no piano, cordas largas e pó de celesta, sem bateria.
    if (step === 0) { chord.forEach(m => strings(k, t, m, d * 16, .6)); strings(k, t, root, d * 16, .5); }
    if (step % 2 === 0) piano(k, t, chord[arp[(step / 2) % 8]] - 12, .3, 1.2);
    melodyAt(melody, b, step).forEach(([, m, len]) => piano(k, t, m, .85, Math.max(1.2, d * len * 1.3)));
    if (step === 8 && b % 2) celesta(k, t, 93, .35, .9);
  });
};

export const scores: Record<TaleId, {title: string; composer: Composer}> = {
  neverland: {title: 'Flying — Terra do Nunca', composer: flying},
  'jolly-roger': {title: 'Jolly Roger — Duelo nas Ondas', composer: jollyRoger},
  wonderland: {title: 'Toca do Coelho — Tic-Tac', composer: rabbitHole},
  mirror: {title: 'Valsa de Cristal', composer: crystalWaltz},
  rose: {title: 'Pétalas ao Luar', composer: moonPetals},
  lamp: {title: 'Noites da Arábia', composer: arabianNights},
  authentic: {title: 'Shine — O Legado', composer: shineLegacy},
};

/** Liga a trilha do conto em `out`. Devolve a função que encerra com fade. */
export function playScore(id: TaleId, ctx: AudioContext, out: AudioNode) {
  const bus = ctx.createGain(), comp = ctx.createDynamicsCompressor(), reverb = room(ctx), wet = ctx.createGain();
  bus.gain.setValueAtTime(.0001, ctx.currentTime); bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.5);
  comp.threshold.value = -16; comp.ratio.value = 3; wet.gain.value = .55;
  reverb.connect(wet).connect(bus); bus.connect(comp).connect(out);
  const stop = scores[id].composer({ctx, dry: bus, wet: reverb, noise: noiseBuffer(ctx)});
  return () => { stop(); bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(.0001, ctx.currentTime, .25); window.setTimeout(() => { bus.disconnect(); }, 1500); };
}
