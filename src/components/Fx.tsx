import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { reduced } from '../lib/app';

/** Slides one highlight under the active child of a segmented control. */
export function useGlide(dep: unknown) {
  const ref = useRef<any>(null);
  useLayoutEffect(() => {
    const el = ref.current as HTMLElement | null;
    if (!el) return;
    const place = () => {
      const a = el.querySelector<HTMLElement>('[data-active="true"]');
      if (!a || !a.offsetWidth) return;
      el.style.setProperty('--gx', a.offsetLeft + 'px');
      el.style.setProperty('--gw', a.offsetWidth + 'px');
    };
    const ro = new ResizeObserver(place);
    ro.observe(el);
    place();
    return () => ro.disconnect();
  }, [dep]);
  return ref;
}

/** Shimmer until the picture has loaded, then fade it in. */
export function Img({ className = '', ...p }: React.ImgHTMLAttributes<HTMLImageElement>) {
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { if (ref.current?.complete) setDone(true); }, []);
  return <img {...p} ref={ref} className={`${className} skel${done ? ' done' : ''}`} onLoad={() => setDone(true)} onError={() => setDone(true)} />;
}

/** Hold with a pointer to confirm. Keyboard and assistive-tech activation (detail 0) acts at once. */
export function HoldButton({ onConfirm, children, label }: { onConfirm: () => void; children: React.ReactNode; label: string }) {
  const [holding, setHolding] = useState(false);
  const t = useRef(0);
  const stop = () => { clearTimeout(t.current); setHolding(false); };
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <button type="button" className={'text hold' + (holding ? ' holding' : '')} aria-label={label} title="Press and hold to remove"
      onPointerDown={(e) => { if (e.button) return; setHolding(true); t.current = window.setTimeout(() => { setHolding(false); onConfirm(); }, 800); }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) onConfirm(); }}>
      {holding ? 'Keep holding' : children}
    </button>
  );
}

/** Tilts the element's picture by how fast the mouse crosses it. */
export const tilt = {
  onPointerMove(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse' || reduced()) return;
    e.currentTarget.style.setProperty('--tilt', Math.max(-7, Math.min(7, e.movementX * 0.6)) + 'deg');
  },
  onPointerLeave(e: React.PointerEvent<HTMLElement>) { e.currentTarget.style.removeProperty('--tilt'); },
};
