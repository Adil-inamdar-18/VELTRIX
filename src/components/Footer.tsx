import React, { useEffect, useRef, useState } from 'react';
import { NAV } from '../lib/data';
import { asset, goTo, scrollToY } from '../lib/app';
import { Button } from './Text';

export default function Footer() {
  const ref = useRef<HTMLElement>(null);
  const [rode, setRode] = useState(false);
  const [rev, setRev] = useState(false);
  const [note, setNote] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setRode(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(ref.current!.querySelector('.plate')!);
    return () => io.disconnect();
  }, []);
  return (
    <footer id="contact" ref={ref} className={'footer' + (rode ? ' rode' : '') + (rev ? ' rev' : '')}>
      <div className="plate">
        <i className="bolt l" /><i className="bolt r" />
        <div className="scene">
          <div className="words">
            <h2>Ride the thrill.<br />Own the <em>road.</em></h2>
            <p>Come down to the showroom on MG Road and take one out.</p>
            <Button kind="light" onClick={() => setNote(true)} onPointerEnter={() => setRev(true)} onPointerLeave={() => setRev(false)} onFocus={() => setRev(true)} onBlur={() => setRev(false)}>Book a test ride</Button>
            {note && <p className="note" role="status">This is a demo site: no booking is sent.</p>}
          </div>
          <div className="rider"><img src={asset('bikes/dart-side.webp')} alt="Dart RC 390, side view" loading="lazy" /></div>
        </div>
        <div className="road" />
        <div className="cols">
          <div><h3>Explore</h3><ul className="links">{NAV.filter(([id]) => id !== 'contact').map(([id, n]) => <li key={id}><a href={'#' + id} onClick={(e) => { e.preventDefault(); goTo(id); }}>{n}</a></li>)}</ul></div>
          <div><h3>Showroom</h3><p>Bikeville Showroom (fictional)<br />MG Road, Bengaluru<br />KA 560001</p></div>
          <div><h3>Opening hours</h3><p>Mon to Fri&nbsp; 9am to 8pm<br />Sat and Sun&nbsp; 10am to 6pm</p></div>
          <div><h3>Say hello</h3><p><a href="mailto:hello@bikeville.example">hello@bikeville.example</a></p><p className="small">No social accounts for this demo brand.</p></div>
        </div>
        <div className="legal">
          <span>© 2026 Bikeville. A frontend demonstration with a fictional brand, not affiliated with any motorcycle maker.</span>
          <button onClick={() => scrollToY(0)}>Back to top ↑</button>
        </div>
      </div>
    </footer>
  );
}