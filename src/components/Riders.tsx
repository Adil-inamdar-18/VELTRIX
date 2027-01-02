import React, { useEffect, useRef, useState } from 'react';
import { BIKES, BikeId } from '../lib/data';
import { asset, openBike, scrollToY, useNear, watchProgress } from '../lib/app';
import { galleryScene, PHOTOS, Plate } from '../engine/gallery';
import { Odometer } from './Text';
import { useGlide } from './Fx';

const ROOMS = ['Dirt', 'Track', 'Street', 'Trust'];

export default function Riders() {
  const sec = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), plates = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof galleryScene> | null>(null);
  const near = useNear(sec, '200%');
  const [room, setRoom] = useState(0);
  const [end, setEnd] = useState(false);
  const [failed, setFailed] = useState(false);
  const rooms = useGlide(room);
  useEffect(() => {
    if (!near) return;
    let off = () => {};
    try {
      scene.current = galleryScene(cv.current!, PHOTOS.map((_, i) => asset(`photos/rider-${i + 1}.webp`)), (l: Record<string, Plate>, rm, walked) => {
        setRoom(rm); setEnd(walked > 58);
        plates.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => {
          const q = l[b.dataset.id!];
          b.style.visibility = q?.on ? 'visible' : 'hidden';
          if (q) b.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, 0)`;
        });
      });
      off = watchProgress(sec.current!, (p) => scene.current?.set(p));
    } catch { setFailed(true); }
    return () => { off(); scene.current?.dispose(); scene.current = null; };
  }, [near]);
  const walk = (i: number) => {
    const el = sec.current!, top = el.getBoundingClientRect().top + scrollY;
    scrollToY(top + (el.offsetHeight - innerHeight) * (scene.current?.progressFor(i) ?? i / 4));
  };
  const hover = (id: BikeId | null) => () => scene.current?.hover(id);
  return (
    <section id="riders" ref={sec} className="riders">
      <div className="pin">
        <canvas ref={cv} aria-hidden="true" />
        {failed && <div className="grid">{PHOTOS.map((p, i) => <figure key={i}><img src={asset(`photos/rider-${i + 1}.webp`)} alt={p[0]} loading="lazy" /><figcaption>{p[0]}</figcaption></figure>)}</div>}
        <div ref={plates} className="plates">
          {BIKES.map((b) => (
            <button key={b.id} data-id={b.id} style={{ visibility: 'hidden' }} onPointerEnter={hover(b.id)} onPointerLeave={hover(null)} onClick={() => openBike(b.id)}>
              <strong>{b.name}</strong><span>Configure</span>
            </button>
          ))}
        </div>
        <div className={'endcard' + (end ? ' on' : '')} aria-hidden={!end}>
          <p>From your first test ride to years of after-sales service, VELTRIX MOTORS stands behind every bike it sells.</p>
          <p><strong><Odometer value={end ? '4.8★' : '0.0★'} /></strong> customer rating (demo)</p>
        </div>
        <nav ref={rooms} className="rooms" aria-label="Gallery rooms">
          {ROOMS.map((n, i) => <button key={n} data-active={room === i} className={room === i ? 'on' : ''} aria-current={room === i ? 'true' : undefined} onClick={() => walk(i)}>{n}</button>)}
        </nav>
        <div className="sr">
          <h2>Ridden by passion</h2>
          <p>Dirt: enduro and motocross. Track: race-bred, flat out. Street: stunts, corners, commutes. Trust: only genuine parts, certified technicians, delivery across India, easy EMI options. Powered by trust.</p>
          <ul>{PHOTOS.map((p) => <li key={p[0]}>{p[0]}: {p[1]}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
