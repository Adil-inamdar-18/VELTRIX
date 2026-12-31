import React, { useEffect, useRef, useState } from 'react';
import { BikeId, bikeById, rupees } from '../lib/data';
import { asset, openBike } from '../lib/app';
import { Button } from './Text';

const OFFERS = ['Free delivery on orders over ₹50,000', 'Easy EMI from ₹4,999 a month', '100% genuine parts', 'New: Fang 1390 R now available', 'Free 3 services on every new bike'];
const DOORS: { name: string; line: string; bikes: BikeId[] }[] = [
  { name: 'Adventure', line: 'Leave the road whenever it suits you.', bikes: ['trail', 'ridge'] },
  { name: 'Naked', line: 'No fairing. Nothing between you and the torque.', bikes: ['fang'] },
  { name: 'Enduro', line: 'Rocks, roots and mud, and light enough to enjoy them.', bikes: ['scrub', 'trail'] },
  { name: 'Street', line: 'Weekday commute, weekend corners.', bikes: ['dart'] },
  { name: 'Touring', line: 'Big tank, tall screen, all day in the saddle.', bikes: ['ridge'] },
];

export function OffersBand() {
  const band = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = 0, last = scrollY, speed = -70, dir = -1, raf = 0, prev = 0, lean = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000 || 0.016); prev = t;
      const v = scrollY - last; last = scrollY;
      if (Math.abs(v) > 0.5) dir = -Math.sign(v);
      speed += (dir * (70 + Math.min(Math.abs(v) * 26, 1500)) - speed) * (1 - Math.exp(-5 * dt));
      const w = row.current!.scrollWidth / 2 || 1;
      x = (((x + speed * dt) % w) - w) % w;
      lean += (Math.max(-16, Math.min(16, -v * 0.4)) - lean) * (1 - Math.exp(-10 * dt));
      row.current!.style.transform = `translate3d(${x}px, 0, 0) skewX(${lean}deg)`;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((e) => { cancelAnimationFrame(raf); if (e[0].isIntersecting) { last = scrollY; raf = requestAnimationFrame(tick); } });
    io.observe(band.current!);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="band-wrap">
      <div className="band" ref={band}>
        <div ref={row}>{[0, 1].map((k) => <ul key={k} aria-hidden={k === 1}>{OFFERS.map((o) => <li key={o}>{o}<i aria-hidden="true">////</i></li>)}</ul>)}</div>
      </div>
    </div>
  );
}

export default function Types() {
  const [open, setOpen] = useState(2);
  const [pick, setPick] = useState<number[]>([0, 0, 0, 0, 0]);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  // fetch and decode the colour pictures before a door needs them
  useEffect(() => {
    const io = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      io.disconnect();
      new Set(DOORS.flatMap((d) => d.bikes)).forEach((b) => { const i = new Image(); i.src = asset(`bikes/${b}-3q.webp`); i.decode().catch(() => {}); });
    }, { rootMargin: '100%' });
    io.observe(document.getElementById('types')!);
    return () => io.disconnect();
  }, []);
  return (
    <section id="types" className="types" aria-label="Types of bike">
      {DOORS.map((d, i) => {
        const on = open === i, id = d.bikes[pick[i]];
        return (
          <div key={d.name} className={'door' + (on ? ' open' : '')}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') timer.current = window.setTimeout(() => setOpen(i), 90); }}
            onPointerLeave={() => clearTimeout(timer.current)}>
            <div className="inner">
              <button className="dname" aria-expanded={on} onClick={() => setOpen(i)}>
                {on ? <svg viewBox="0 0 600 130" preserveAspectRatio="none" role="img" aria-label={d.name}><text x="0" y="122" textLength="600" lengthAdjust="spacingAndGlyphs">{d.name.toUpperCase()}</text></svg> : d.name}
              </button>
              <img className="duo" src={asset(`bikes/${d.bikes[0]}-front.webp`)} alt="" loading="lazy" />
              {on && (
                <div className="body">
                  <div className="info">
                    <p>{d.line}</p>
                    <ul>{d.bikes.map((b, k) => <li key={b}><button aria-pressed={pick[i] === k} onClick={() => setPick(pick.map((v, n) => (n === i ? k : v)))}><strong>{bikeById(b).name}</strong><small>{rupees(bikeById(b).price)}</small></button></li>)}</ul>
                    <Button kind="dark" onClick={() => openBike(id)}>Configure</Button>
                  </div>
                  <img key={id} className="hero-bike" src={asset(`bikes/${id}-3q.webp`)} alt={bikeById(id).name} />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}