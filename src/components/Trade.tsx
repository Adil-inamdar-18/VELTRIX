import React, { useEffect, useRef, useState } from 'react';
import { asset, goTo, watchProgress } from '../lib/app';
import { Button, Headline } from './Text';

export default function Trade() {
  const sec = useRef<HTMLElement>(null);
  const [side, setSide] = useState<'' | 'sell' | 'find'>('');
  const [form, setForm] = useState(false);
  useEffect(() => watchProgress(sec.current!, (_, top) => {
    sec.current!.style.setProperty('--drift', String(Math.max(-1, Math.min(1, top / innerHeight))));
  }), []);
  return (
    <section id="trade" ref={sec} className={'trade ' + side}>
      <div className="half sell" onPointerEnter={() => setSide('sell')} onPointerLeave={() => setSide('')} onFocus={() => setSide('sell')}>
        <img src={asset('photos/trade-sell.webp')} alt="A parked motorcycle at golden hour" loading="lazy" />
        <div>
          <Headline text="Want to sell your bike?" />
          <p>Get a valuation and trade in towards your next ride.</p>
          <Button kind="dark" onClick={() => setForm(!form)} aria-expanded={form}>Sell now</Button>
          {form && <p className="note" role="status">This is a frontend demo, so no valuation request is sent. In a real shop this would open the trade-in form.</p>}
        </div>
      </div>
      <div className="half find" onPointerEnter={() => setSide('find')} onPointerLeave={() => setSide('')} onFocus={() => setSide('find')}>
        <img src={asset('photos/trade-find.webp')} alt="A rider heading down a mountain road" loading="lazy" />
        <div>
          <Headline text="Looking for a bike?" />
          <p>Browse the full range and find the one that fits your ride.</p>
          <Button onClick={() => goTo('bikes')}>Find a bike</Button>
        </div>
      </div>
    </section>
  );
}
