import React, { useEffect, useRef, useState } from 'react';
import { BIKES, BikeId, FINISHES, FinishId, bikeById, rupees } from '../lib/data';
import { asset, cart, reduced, scrollToY, sectionTop, useCart, useNear } from '../lib/app';
import { showroom, ShowroomState, LookName, Label } from '../engine/showroom';
import { fontsReady } from '../engine/tex';
import { Button, Headline, Odometer } from './Text';
import { useGlide } from './Fx';

export default function Bikes() {
  const sec = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), labels = useRef<HTMLDivElement>(null), back = useRef<HTMLButtonElement>(null);
  const near = useNear(sec, '80%');
  const [chosen, setChosen] = useState<BikeId | null>(null);
  const [finish, setFinish] = useState<FinishId>('orange');
  const [look, setLook] = useState<LookName>('studio');
  const [parked, setParked] = useState(false);
  const [sweep, setSweep] = useState(0);
  const [failed, setFailed] = useState(false);
  const { items } = useCart();
  const looks = useGlide(look + chosen);
  const [adding, setAdding] = useState('');
  useEffect(() => { if (!adding) return; const t = setTimeout(() => setAdding(''), 800); return () => clearTimeout(t); }, [adding]);
  const state = useRef<ShowroomState>({ chosen: null, hover: null, finish: 'orange', look: 'studio' });
  Object.assign(state.current, { chosen, finish, look });
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!near) return;
    let off: (() => void) | undefined, dead = false, was = false;
    fontsReady().then(() => {
      if (dead) return;
      try {
        off = showroom(cv.current!, state.current, (l: Record<string, Label>, p) => {
          if (p !== was) { was = p; setParked(p); }
          labels.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => {
            const q = l[b.dataset.id!];
            if (q) { b.style.transform = `translate(${q.x}px, ${q.y}px)`; b.style.width = q.w + 'px'; b.style.height = q.h + 'px'; }
          });
        }, reduced());
      } catch { setFailed(true); }
    });
    return () => { dead = true; off?.(); };
  }, [near]);

  const choose = (id: BikeId, f?: FinishId) => {
    setChosen(id); setFinish(f ?? bikeById(id).own); setLook('studio');
  };
  const close = () => { setChosen(null); setTimeout(() => opener.current?.focus({ preventScroll: true }), 50); };

  useEffect(() => {
    let t1 = 0, t2 = 0;
    const open = (e: Event) => {
      const { id, finish: f } = (e as CustomEvent).detail;
      opener.current = document.activeElement as HTMLElement;
      setSweep((n) => n + 1);
      t1 = window.setTimeout(() => {
        scrollToY(sectionTop('bikes') + innerHeight * 0.3, false);
        state.current.instant = true;
        choose(id, f);
      }, 380);
      t2 = window.setTimeout(() => setSweep(0), 1100);
    };
    addEventListener('open-bike', open);
    return () => { removeEventListener('open-bike', open); clearTimeout(t1); clearTimeout(t2); };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('configuring', !!chosen);
    if (!chosen) return;
    back.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close(); };
    addEventListener('keydown', esc);
    return () => { removeEventListener('keydown', esc); document.documentElement.classList.remove('configuring'); };
  }, [chosen]);

  const b = chosen ? bikeById(chosen) : null;
  const inCart = !!b && items.some((i) => i.bike === b.id && i.finish === finish);
  return (
    <section id="bikes" ref={sec} className="bikes">
      <div className={'pin' + (chosen ? ' conf' : '')}>
        <div className="stage">
          <canvas ref={cv} aria-hidden="true" />
          {b && <p className="hint">Drag the bike to look around it.</p>}
        </div>
        <div className="title" inert={!!chosen || undefined}>
          <Headline text="Choose your ride" />
          <p>Select a bike to configure it.</p>
        </div>
        <div ref={labels} className={'labels' + (parked && !failed ? ' parked' : '') + (failed ? ' list' : '')} hidden={!!chosen}>
          {BIKES.map((x) => (
            <button key={x.id} data-id={x.id}
              onPointerEnter={() => { state.current.hover = x.id; }} onPointerLeave={() => { state.current.hover = null; }}
              onFocus={() => { state.current.hover = x.id; }} onBlur={() => { state.current.hover = null; }}
              onClick={(e) => { opener.current = e.currentTarget; state.current.hover = null; choose(x.id); }}>
              {failed && <img src={asset(`bikes/${x.id}-3q.webp`)} alt="" />}
              <span><strong>{x.name}</strong><small>{rupees(x.price)}</small></span>
            </button>
          ))}
        </div>
        <aside className="panel" aria-label="Configurator" hidden={!b}>
          {b && (
            <>
              <button ref={back} className="back" onClick={close}>← Back to all bikes</button>
              <h3>{b.name}</h3>
              <p className="price"><Odometer value={rupees(b.price)} /></p>
              <p className="lab"><b>Finish</b> {FINISHES.find((f) => f.id === finish)!.name}</p>
              <div className="swatches" role="radiogroup" aria-label="Finish">
                {FINISHES.map((f) => <button key={f.id} role="radio" aria-checked={finish === f.id} aria-label={f.name} style={{ background: f.hex }} onClick={() => setFinish(f.id)} />)}
              </div>
              <p className="lab"><b>Lighting</b></p>
              <div ref={looks} className="looks" role="radiogroup" aria-label="Lighting">
                {(['studio', 'sunset', 'night'] as const).map((l) => <button key={l} role="radio" data-active={look === l} aria-checked={look === l} onClick={() => setLook(l)}>{l[0].toUpperCase() + l.slice(1)}</button>)}
              </div>
              <dl>{b.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {adding === b.id + finish
                ? <Button className="working" aria-disabled="true">Adding to cart</Button>
                : inCart
                ? <Button kind="light" onClick={() => cart.open(true)}>View cart</Button>
                : <Button onClick={() => { cart.add(b.id, finish); setAdding(b.id + finish); }}>Add to cart</Button>}
            </>
          )}
        </aside>
      </div>
      {sweep > 0 && <div key={sweep} className="sweep" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: i * 50 + 'ms' }} />)}</div>}
    </section>
  );
}