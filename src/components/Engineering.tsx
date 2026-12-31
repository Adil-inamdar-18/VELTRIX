import React, { useEffect, useRef, useState } from 'react';
import { asset, useNear, watchProgress } from '../lib/app';
import { explodeScene, PART_INFO, Tag } from '../engine/explode';
import { Headline } from './Text';

const CAPS = [
  ['Built for the Dirt', 'Tested where it matters most, off the tarmac.'],
  ['Engineered to Push Limits', 'Precision suspension and race-bred power, ready for any terrain.'],
  ['Ready When You Are', 'From the showroom to the trail, in one ride.'],
];
const DETAILS = [['detail-engine', 'Engine'], ['detail-wheel', 'Wheel and brake'], ['detail-suspension', 'Front end']];

export default function Engineering() {
  const sec = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null);
  const near = useNear(sec, '200%');
  const [cap, setCap] = useState(0);
  const [whole, setWhole] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!near) return;
    let off = () => {}, scene: ReturnType<typeof explodeScene> | null = null;
    try {
      scene = explodeScene(cv.current!, (list: Tag[]) => {
        const els = tags.current?.children;
        if (!els) return;
        const w = cv.current!.clientWidth, h = cv.current!.clientHeight;
        list.forEach((t, i) => {
          const el = els[i] as HTMLElement;
          el.style.opacity = String(t.x > 30 && t.x < w - 30 ? t.on : 0);
          el.style.transform = `translate(${t.x}px, ${t.y}px)`;
          el.classList.toggle('below', t.y > h * 0.55);
          el.classList.toggle('flip', t.x > w - 190);
        });
      });
      off = watchProgress(sec.current!, (p) => { scene!.set(p); setCap(p < 0.34 ? 0 : p < 0.67 ? 1 : 2); setWhole(p < 0.12 || p > 0.93); });
    } catch { setFailed(true); }
    return () => { off(); scene?.dispose(); };
  }, [near]);
  return (
    <section id="engineering" ref={sec} className="engineering">
      <div className="pin">
        <canvas ref={cv} role="img" aria-label="A motorcycle that comes apart into its parts as you scroll, then goes back together" />
        {failed && <img className="fallback" src={asset('bikes/fang-side.webp')} alt="Fang 1390 R, side view" />}
        <div ref={tags} className="tags" aria-hidden="true">{PART_INFO.map((p) => <div key={p.part} style={{ opacity: 0 }}><span>{p.label}</span></div>)}</div>
        <div className="details" data-on={whole}>
          {DETAILS.map(([f, n]) => <figure key={f}><img src={asset(`photos/${f}.webp`)} alt={n + ' close-up'} loading="lazy" /><figcaption>{n}</figcaption></figure>)}
        </div>
        <div className="caption" key={cap}>
          <Headline text={CAPS[cap][0]} />
          <p>{CAPS[cap][1]}</p>
        </div>
      </div>
    </section>
  );
}
