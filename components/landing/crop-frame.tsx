'use client';
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react';

export type Crop = {zoom: number; x: number; y: number}; // x/y: centro do enquadramento, 0..1 da imagem
export const initialCrop: Crop = {zoom: 1, x: .5, y: .5};
type Size = {w: number; h: number};

function coverScale(image: Size, frame: Size, zoom: number) { return Math.max(frame.w / image.w, frame.h / image.h) * zoom; }
/** Mantém o enquadramento sempre coberto pela imagem. */
function clampCrop(crop: Crop, image: Size, frame: Size): Crop {
  const scale = coverScale(image, frame, crop.zoom);
  const halfW = frame.w / scale / 2 / image.w, halfH = frame.h / scale / 2 / image.h;
  return {zoom: crop.zoom, x: Math.min(1 - halfW, Math.max(halfW, crop.x)), y: Math.min(1 - halfH, Math.max(halfH, crop.y))};
}

/** Recorta para um JPEG do tamanho pedido, usando o mesmo enquadramento da prévia. */
export async function renderCrop(file: Blob, crop: Crop, out: Size): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try { image.src = url; await image.decode(); } finally { URL.revokeObjectURL(url); }
  const natural = {w: image.naturalWidth, h: image.naturalHeight};
  const safe = clampCrop(crop, natural, out);
  const scale = coverScale(natural, out, safe.zoom);
  const sw = out.w / scale, sh = out.h / scale;
  const canvas = document.createElement('canvas'); canvas.width = out.w; canvas.height = out.h;
  const context = canvas.getContext('2d'); if (!context) throw new Error('canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, safe.x * natural.w - sw / 2, safe.y * natural.h - sh / 2, sw, sh, 0, 0, out.w, out.h);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('canvas')), 'image/jpeg', .88));
}

type Props = {src: string | null; crop: Crop; onCrop: (crop: Crop) => void; label: string; className?: string; empty: ReactNode};
export default function CropFrame({src, crop, onCrop, label, className = '', empty}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Size>({w: 1, h: 1});
  const [image, setImage] = useState<Size | null>(null);
  const drag = useRef<{id: number; startX: number; startY: number; origin: Crop} | null>(null);

  useEffect(() => {
    const element = frameRef.current; if (!element) return;
    const observer = new ResizeObserver(([entry]) => setFrame({w: entry.contentRect.width || 1, h: entry.contentRect.height || 1}));
    observer.observe(element); return () => observer.disconnect();
  }, []);
  useEffect(() => { setImage(null); }, [src]);
  // O zoom vem do controle deslizante: reenquadra para nunca mostrar borda vazia.
  useEffect(() => {
    if (!image) return;
    const next = clampCrop(crop, image, frame);
    if (next.x !== crop.x || next.y !== crop.y) onCrop(next);
  }, [crop, image, frame, onCrop]);

  const scale = image ? coverScale(image, frame, crop.zoom) : 1;
  function move(dx: number, dy: number, origin = crop) {
    if (!image) return;
    onCrop(clampCrop({...origin, x: origin.x - dx / scale / image.w, y: origin.y - dy / scale / image.h}, image, frame));
  }
  function down(event: PointerEvent<HTMLDivElement>) {
    if (!src || event.button !== 0) return;
    drag.current = {id: event.pointerId, startX: event.clientX, startY: event.clientY, origin: crop};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current; if (!state || state.id !== event.pointerId) return;
    move(event.clientX - state.startX, event.clientY - state.startY, state.origin);
  }
  function key(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 30 : 10;
    const moves: Record<string, [number, number]> = {ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step]};
    if (moves[event.key]) { event.preventDefault(); move(...moves[event.key]); }
    if ((event.key === '+' || event.key === '=') && image) { event.preventDefault(); onCrop(clampCrop({...crop, zoom: Math.min(3, crop.zoom + .1)}, image, frame)); }
    if (event.key === '-' && image) { event.preventDefault(); onCrop(clampCrop({...crop, zoom: Math.max(1, crop.zoom - .1)}, image, frame)); }
  }

  const style = image ? {
    width: image.w * scale, height: image.h * scale,
    transform: `translate(${frame.w / 2 - crop.x * image.w * scale}px, ${frame.h / 2 - crop.y * image.h * scale}px)`,
  } : {opacity: 0};
  return <div ref={frameRef} className={`crop-frame ${className}${src ? ' has-image' : ''}`} role={src ? 'img' : undefined} aria-label={src ? `${label}. Arraste ou use as setas para enquadrar; + e - para zoom.` : undefined}
    tabIndex={src ? 0 : -1} onPointerDown={down} onPointerMove={pointerMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={key}>
    {src ? <img src={src} alt="" draggable={false} style={style} onLoad={event => {
      const next = {w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight};
      setImage(next); onCrop(clampCrop(crop, next, frame));
    }}/> : empty}
  </div>;
}
