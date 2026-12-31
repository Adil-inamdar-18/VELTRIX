import { useEffect, useState, useSyncExternalStore } from 'react';
import { BikeId, FinishId, bikeById } from './data';

/** Asset URL. The single-file preview fills window.__ASSETS with data URLs. */
export const asset = (p: string): string => (typeof window !== 'undefined' && (window as any).__ASSETS?.[p]) || '/assets/' + p;

export const isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function scrollToY(y: number, smooth = true) {
  window.scrollTo({ top: y, behavior: smooth && !reduced() ? 'smooth' : 'instant' as ScrollBehavior });
}
export const sectionTop = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY;
export function goTo(id: string) {
  // the bikes section is pinned: land where they are parked
  const extra = id === 'bikes' ? window.innerHeight * 0.3 : 0;
  scrollToY(sectionTop(id) + extra);
}

/** Calls back with 0..1: how far a tall section has been scrolled through. Positions are cached. */
export function watchProgress(el: HTMLElement, cb: (p: number, rawTop: number) => void) {
  let top = 0, len = 1, raf = 0;
  const run = () => { raf = 0; const t = top - window.scrollY; cb(Math.min(1, Math.max(0, -t / len)), t); };
  const ask = () => { if (!raf) raf = requestAnimationFrame(run); };
  const measure = () => { const r = el.getBoundingClientRect(); top = r.top + window.scrollY; len = Math.max(1, r.height - window.innerHeight); ask(); };
  const ro = new ResizeObserver(measure);
  ro.observe(el); ro.observe(document.body);
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', measure);
  measure();
  return () => { ro.disconnect(); window.removeEventListener('scroll', ask); window.removeEventListener('resize', measure); cancelAnimationFrame(raf); };
}

export function useNear(ref: { current: Element | null }, margin = '150%') {
  const [near, set] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { set(true); io.disconnect(); } }, { rootMargin: margin });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, margin]);
  return near;
}

// ---------- cart ----------
export type Item = { bike: BikeId; finish: FinishId; qty: number };
type State = { items: Item[]; open: boolean };
const KEY = 'veltrix-cart-v1';
const OLD_KEY = 'bikeville-cart-v1'; // read once so carts saved before the rename are kept
const EMPTY: State = { items: [], open: false };
let state: State = EMPTY;
const subs = new Set<() => void>();
function set(next: State, save = true) {
  state = next;
  if (save) try { localStorage.setItem(KEY, JSON.stringify(state.items)); } catch { /* private window */ }
  subs.forEach((f) => f());
}
const same = (a: Item, bike: BikeId, finish: FinishId) => a.bike === bike && a.finish === finish;
export const cart = {
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY) ?? '[]');
      const items = (Array.isArray(raw) ? raw : []).filter((i: Item) => i && bikeById(i.bike) && i.qty > 0);
      set({ ...state, items }, false);
    } catch { /* unreadable storage: start empty */ }
  },
  add(bike: BikeId, finish: FinishId) {
    if (!state.items.some((i) => same(i, bike, finish))) set({ ...state, items: [...state.items, { bike, finish, qty: 1 }] });
  },
  qty(bike: BikeId, finish: FinishId, d: number) {
    set({ ...state, items: state.items.map((i) => (same(i, bike, finish) ? { ...i, qty: Math.min(9, Math.max(1, i.qty + d)) } : i)) });
  },
  remove(bike: BikeId, finish: FinishId) { set({ ...state, items: state.items.filter((i) => !same(i, bike, finish)) }); },
  open(v: boolean) { set({ ...state, open: v }, false); },
};
export const useCart = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => EMPTY);
export const cartTotal = (items: Item[]) => items.reduce((n, i) => n + bikeById(i.bike).price * i.qty, 0);
export const cartCount = (items: Item[]) => items.reduce((n, i) => n + i.qty, 0);

/** Open a bike in the configurator from anywhere. */
export const openBike = (id: BikeId, finish?: FinishId) => window.dispatchEvent(new CustomEvent('open-bike', { detail: { id, finish } }));
