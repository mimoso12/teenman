'use client';
import {useAnimationFrame, useMotionValue, useReducedMotion} from 'motion/react';

/**
 * Rotação contínua de disco que acelera/desacelera suavemente entre tocando e pausado.
 * Trocar a duração de um `animate={{rotate:360}}` reinicia a animação e dá tranco; aqui a velocidade é interpolada a cada quadro.
 */
export function useSpin(playing: boolean, {playingMs = 3200, idleMs = 14000} = {}) {
  const calm = useReducedMotion();
  const rotate = useMotionValue(0), speed = useMotionValue(360 / idleMs);
  useAnimationFrame((_, delta) => {
    if (calm) return;
    const step = Math.min(delta, 64), target = 360 / (playing ? playingMs : idleMs);
    const current = speed.get() + (target - speed.get()) * Math.min(1, step / 400);
    speed.set(current);
    rotate.set((rotate.get() + current * step) % 360);
  });
  return rotate;
}
