import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BikeId, bikeById, rupees } from '../lib/data';
import { asset, openBike, reduced } from '../lib/app';
import { Button, Headline } from './Text';

const REELS: { file: string; tag: string; title: string; place: string; story: string; bike: BikeId }[] = [
  { file: 'reel-1', tag: 'Wheelie', title: 'One wheel will do', place: 'Country lane', story: 'Past the fields, front up, and it stays there.', bike: 'scrub' },
  { file: 'reel-2', tag: 'Open road', title: 'Grey sky, long road', place: 'Highway', story: 'Nothing but lane markings and the sound of the twin.', bike: 'ridge' },
  { file: 'reel-3', tag: 'Burnout', title: 'Smoke in the yard', place: 'Workshop yard', story: 'Front brake on, rear wheel loose, smoke everywhere.', bike: 'fang' },
  { file: 'reel-4', tag: 'Up close', title: 'Piece by piece', place: 'Studio', story: 'A slow walk past the frame, the engine and the paint.', bike: 'dart' },
];
const N = 12, LEN = '0:04';
/** WebM where it plays, MP4 elsewhere (older iPhones). */
const reelSrc = (file: string) => {
  const webm = typeof document !== 'undefined' && document.createElement('video').canPlayType('video/webm; codecs="vp9,opus"');
  return asset(`reels/${file}.${webm ? 'webm' : 'mp4'}`);
};

export default function Blogs() {
  const sec = useRef<HTMLElement>(null), ring = useRef<HTMLDivElement>(null);
  const pos = useRef(0), goal = useRef<number | null>(null), rest = useRef(0), drag = useRef<{ x: number; p: number; moved: boolean; v: number; t: number; last: number } | null>(null), hover = useRef(false);
  const [mid, setMid] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false); // videos stay mounted once shown: no blank flash on return
  const [open, setOpen] = useState<number | null>(null);
  const pausedRef = useRef(false); pausedRef.current = paused || open !== null || reduced();

  useEffect(() => {
    let raf = 0, prev = 0, shown = 0, w = 0;
    // card width is read on resize only, never inside the animation
    const size = new ResizeObserver(() => { w = (ring.current!.children[0] as HTMLElement).offsetWidth; tick(prev); cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(tick); });
    let on = false;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000 || 0.016); prev = t;
      const cards = ring.current!.children as HTMLCollectionOf<HTMLElement>;
      if (!drag.current?.moved) {
        if (goal.current !== null) {
          pos.current += (goal.current - pos.current) * (1 - Math.exp(-7 * dt));
          if (Math.abs(goal.current - pos.current) < 0.002) { pos.current = goal.current; goal.current = null; rest.current = t + 2500; }
        } else if (!pausedRef.current && !hover.current && t > rest.current) pos.current += 0.125 * dt;
      }
      if (!w) w = cards[0].offsetWidth;
      for (let i = 0; i < N; i++) {
        let o = ((i - pos.current) % N + N) % N; if (o > N / 2) o -= N;
        const a = Math.abs(o), s = Math.sign(o);
        cards[i].style.transform = `translateX(${s * 1.12 * Math.pow(a, 1.055) * w}px) translateZ(${-0.28 * Math.pow(a, 1.4) * w}px) rotateY(${-s * Math.min(a * 9, 45)}deg)`;
        cards[i].style.visibility = a > 5.4 ? 'hidden' : 'visible';
        cards[i].style.zIndex = String(20 - Math.round(a * 2));
      }
      const m = ((Math.round(pos.current) % N) + N) % N;
      if (m !== shown) { shown = m; setMid(m); }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((e) => { setVisible(e[0].isIntersecting); if (e[0].isIntersecting) setSeen(true); cancelAnimationFrame(raf); on = e[0].isIntersecting; if (on) raf = requestAnimationFrame(tick); }, { threshold: 0.2 });
    io.observe(sec.current!);
    size.observe(ring.current!);
    tick(0); cancelAnimationFrame(raf);
    return () => { size.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    ring.current!.querySelectorAll('video').forEach((v) => {
      const i = Number((v as HTMLVideoElement).dataset.i);
      const d = Math.min((i - mid + N) % N, (mid - i + N) % N);
      if (visible && open === null && !reduced() && d <= (innerWidth < 700 ? 0 : 1)) v.play().catch(() => {}); else v.pause();
    });
  }, [mid, visible, open, seen]);

  const step = (d: number) => { goal.current = Math.round(goal.current ?? pos.current) + d; };
  const down = (e: React.PointerEvent) => { drag.current = { x: e.clientX, p: pos.current, moved: false, v: 0, t: e.timeStamp, last: e.clientX }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const w = (ring.current!.children[0] as HTMLElement).offsetWidth * 1.12;
    if (!d.moved && Math.abs(e.clientX - d.x) > 8) { d.moved = true; goal.current = null; ring.current!.setPointerCapture(e.pointerId); }
    if (d.moved) {
      pos.current = d.p - (e.clientX - d.x) / w;
      d.v = (e.clientX - d.last) / Math.max(1, e.timeStamp - d.t); d.last = e.clientX; d.t = e.timeStamp;
    }
  };
  const up = () => {
    const d = drag.current; if (!d) return;
    if (d.moved) goal.current = Math.round(pos.current - d.v * 0.6);
    setTimeout(() => { drag.current = null; }, 0);
  };
  const wheel = (e: React.WheelEvent) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) + 4 && goal.current === null) step(Math.sign(e.deltaX)); };

  return (
    <section id="blogs" ref={sec} className="blogs">
      <div className="head">
        <Headline text="Rider blogs" />
        <p>Wheelies, burnouts and long empty roads. Tap a reel to watch it with the sound on.</p>
        <div className="ctrl">
          <button className="round" aria-label="Previous reel" onClick={() => step(-1)}>‹</button>
          <button className={'round main' + (paused ? '' : ' spin')} key={mid + String(paused)} aria-label={paused ? 'Play the wheel' : 'Pause the wheel'} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
          <button className="round" aria-label="Next reel" onClick={() => step(1)}>›</button>
        </div>
      </div>
      <div className="wheel">
        <div ref={ring} className="ring" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') hover.current = true; }} onPointerLeave={() => { hover.current = false; }}>
          {Array.from({ length: N }, (_, i) => {
            const r = REELS[i % 4];
            return (
              <button key={i} className={'card' + (i === mid ? ' mid' : '')} tabIndex={Math.min((i - mid + N) % N, (mid - i + N) % N) <= 1 ? 0 : -1}
                aria-label={`Watch: ${r.title}`} onClick={() => { if (!drag.current?.moved) setOpen(i % 4); }}>
                {seen && <video data-i={i} muted loop playsInline preload="none" poster={asset(`reels/${r.file}.webp`)} src={reelSrc(r.file)} />}
                <span className="tag">{r.tag}</span><span className="len">{LEN}</span>
                <span className="play" aria-hidden="true">▶</span>
                <span className="cap"><strong>{r.title}</strong><small>{r.place}</small></span>
              </button>
            );
          })}
        </div>
      </div>
      {open !== null && <Viewer start={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Viewer({ start, onClose }: { start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null), vid = useRef<HTMLVideoElement>(null), bar = useRef<HTMLSpanElement>(null), card = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; hold: number; held: boolean } | null>(null);
  const r = REELS[i], bike = bikeById(r.bike);
  const skip = useCallback((d: number) => { setI((v) => (v + d + 4) % 4); setPaused(false); }, []);
  const finish = useCallback((then?: () => void) => { dlg.current?.close(); onClose(); if (then) setTimeout(then, 30); }, [onClose]);

  useEffect(() => {
    const back = document.activeElement as HTMLElement;
    dlg.current!.showModal();
    document.documentElement.classList.add('locked');
    return () => { document.documentElement.classList.remove('locked'); back?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const v = vid.current!;
    v.muted = muted;
    if (paused) v.pause();
    else v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); });
  }, [i, paused, muted]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') skip(1);
    else if (e.key === 'ArrowLeft') skip(-1);
    else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); setPaused((p) => !p); }
    else if (e.key.toLowerCase() === 'm') setMuted((m) => !m);
  };
  const down = (e: React.PointerEvent) => {
    const p = { x: e.clientX, y: e.clientY, held: false, hold: 0 };
    p.hold = window.setTimeout(() => { p.held = true; vid.current?.pause(); }, 220);
    press.current = p;
  };
  const move = (e: React.PointerEvent) => {
    const p = press.current; if (!p) return;
    const dy = e.clientY - p.y;
    if (Math.hypot(e.clientX - p.x, dy) > 10) clearTimeout(p.hold);
    if (dy > 10) card.current!.style.transform = `translateY(${dy}px) scale(${1 - Math.min(dy, 300) / 2000})`;
  };
  const up = (e: React.PointerEvent) => {
    const p = press.current; if (!p) return;
    press.current = null; clearTimeout(p.hold);
    card.current!.style.transform = '';
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (dy > 110) finish();
    else if (Math.abs(dx) > 45) skip(dx < 0 ? 1 : -1);
    else if (p.held) { if (!paused) vid.current?.play().catch(() => {}); }
    else if (Math.hypot(dx, dy) <= 10) {
      const box = e.currentTarget.getBoundingClientRect(), f = (e.clientX - box.left) / box.width;
      if (f < 1 / 3) skip(-1); else if (f > 2 / 3) skip(1); else setPaused((v) => !v);
    }
  };

  return (
    <dialog ref={dlg} className="viewer" aria-label="Reel viewer" onCancel={(e) => { e.preventDefault(); finish(); }} onKeyDown={key}>
      <img className="glow" src={asset(`reels/${r.file}.webp`)} alt="" />
      <button className="side prev" onClick={() => skip(-1)} aria-label="Previous reel"><img src={asset(`reels/${REELS[(i + 3) % 4].file}.webp`)} alt="" /></button>
      <div ref={card} className="vcard">
        <video ref={vid} playsInline poster={asset(`reels/${r.file}.webp`)} src={reelSrc(r.file)}
          onTimeUpdate={(e) => { const v = e.currentTarget; if (bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`; }} onEnded={() => skip(1)} />
        <div className="touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { press.current = null; }} />
        <div className="bars">{REELS.map((_, k) => <i key={k}><span ref={k === i ? bar : undefined} key={k + '-' + i} style={{ transform: `scaleX(${k < i ? 1 : 0})` }} /></i>)}</div>
        <div className="vtop">
          <b>VM</b><span><strong>VELTRIX MOTORS</strong><small>{r.place}</small></span>
          <button aria-label={paused ? 'Play' : 'Pause'} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
          <button aria-label={muted ? 'Sound on' : 'Mute'} aria-pressed={muted} onClick={() => setMuted(!muted)}>{muted ? '🔇' : '🔊'}</button>
          <button aria-label="Close" onClick={() => finish()}>✕</button>
        </div>
        <div className="vbottom">
          <h3>{r.title}</h3>
          <p>{r.story}</p>
          <div><span><small>Filmed on</small><strong>{bike.name}</strong><small>{rupees(bike.price)}</small></span><Button onClick={() => finish(() => openBike(bike.id))}>See it</Button></div>
        </div>
      </div>
      <button className="side next" onClick={() => skip(1)} aria-label="Next reel"><img src={asset(`reels/${REELS[(i + 1) % 4].file}.webp`)} alt="" /></button>
      <p className="keys">Arrow keys to skip. Space to pause. M for sound. Esc to close.</p>
    </dialog>
  );
}