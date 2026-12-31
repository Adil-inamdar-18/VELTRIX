import React, { useEffect, useRef, useState } from 'react';
import { asset, reduced, watchProgress } from '../lib/app';
import { heroScene } from '../engine/hero';
import { Headline, Odometer } from './Text';

const MSG = [
  { from: 0, to: 0.15, pos: 'centre', over: 'VELTRIX MOTORS', title: 'Ready to Race', body: 'Scroll to begin the ride.' },
  { from: 0.18, to: 0.43, pos: 'left', title: 'Engineered with intent', body: 'Every bike begins with obsessive engineering: race-bred ideas, built to outlast the road.' },
  { from: 0.46, to: 0.71, pos: 'right', title: 'Built for Every Terrain', body: 'From city streets to backcountry trails, there is a bike here for how you ride.' },
  { from: 0.74, to: 1.01, pos: 'left', title: 'Join the Orange Crew', body: 'Come in, pick yours, and take it out.' },
];

export default function Hero() {
  const sec = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0);
  const [live, setLive] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (reduced()) return;
    let scene: ReturnType<typeof heroScene> | null = null;
    try { scene = heroScene(cv.current!, () => setLive(true)); } catch { return; /* the poster stays */ }
    const off = watchProgress(sec.current!, (v) => scene!.set(v));
    return () => { off(); scene!.dispose(); };
  }, []);
  useEffect(() => watchProgress(sec.current!, (v) => setP(Math.round(v * 100) / 100)), []);
  useEffect(() => { const t = setTimeout(() => setSeen(true), 2000); return () => clearTimeout(t); }, []);
  return (
    <section id="home" ref={sec} className="hero">
      <div className="pin">
        <img className="poster" src={asset('photos/hero-poster.webp')} alt="A motorcycle showroom at dusk with an orange VELTRIX MOTORS sign" />
        <canvas ref={cv} className={live ? 'live' : ''} aria-hidden="true" />
        {MSG.map((m, i) => {
          const on = seen && p >= m.from && p < m.to;
          return (
            <div key={i} className={`msg ${m.pos}${on ? ' on' : ''}`} aria-hidden={!on}>
              {m.over && <p className="over">{m.over}</p>}
              <Headline as={i === 0 ? 'h1' : 'h2'} text={m.title} />
              <p>{m.body}</p>
            </div>
          );
        })}
        <ul className="stats">
          {[['25+', 'Years racing'], ['500+', 'Bikes delivered'], ['50+', 'Cities served']].map(([n, l]) => (
            <li key={l}><strong><Odometer value={seen ? n : n.replace(/\d/g, '0')} /></strong><small>{l}</small></li>
          ))}
          <li className="demo">Demo figures</li>
        </ul>
        <div className={'arrows' + (p > 0.1 ? ' off' : '')} aria-hidden="true">⌄</div>
      </div>
    </section>
  );
}