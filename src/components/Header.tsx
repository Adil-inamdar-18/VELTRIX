import React, { useEffect, useRef, useState } from 'react';
import { BIKES, NAV, rupees } from '../lib/data';
import { asset, cart, cartCount, goTo, openBike, sectionTop, useCart } from '../lib/app';

export default function Header() {
  const [cur, setCur] = useState('home');
  const [hidden, setHidden] = useState(false);
  const [compact, setCompact] = useState(false);
  const [bikes, setBikes] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pill, setPill] = useState({ x: 0, w: 0 });
  const bar = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null), line = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0), closeT = useRef(0);
  const count = cartCount(useCart().items);

  useEffect(() => {
    let tops: number[] = [], len = 1, last = 0, raf = 0;
    const measure = () => { tops = NAV.map(([id]) => sectionTop(id)); len = document.documentElement.scrollHeight - innerHeight || 1; run(); };
    const run = () => {
      raf = 0;
      const y = scrollY;
      setCompact(y > 24);
      if (Math.abs(y - last) > 6) { setHidden(y > last && y > 320 && performance.now() > holdUntil.current); last = y; }
      line.current!.style.transform = `scaleX(${y / len})`;
      let id: string = 'home';
      tops.forEach((t, i) => { if (t - y <= innerHeight * 0.45) id = NAV[i][0]; });
      setCur(y >= len - 4 ? 'contact' : id);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(run); };
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    addEventListener('scroll', ask, { passive: true });
    return () => { ro.disconnect(); removeEventListener('scroll', ask); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    const place = () => {
      const a = nav.current?.querySelector<HTMLElement>(`[data-id="${cur}"]`);
      if (a) setPill({ x: a.offsetLeft, w: a.offsetWidth });
    };
    place();
    document.fonts.ready.then(place);
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [cur]);

  useEffect(() => {
    document.documentElement.classList.toggle('locked-menu', menu);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); setBikes(false); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    holdUntil.current = performance.now() + 1700;
    setMenu(false); setBikes(false); setHidden(false);
    document.documentElement.classList.remove('locked-menu');
    goTo(id);
  };
  const enter = () => { clearTimeout(closeT.current); setBikes(true); };
  const leave = () => { closeT.current = window.setTimeout(() => setBikes(false), 160); };
  const pick = (id: (typeof BIKES)[number]['id']) => { setBikes(false); setMenu(false); openBike(id); };

  return (
    <>
      <header ref={bar} className={`header${hidden && !menu && !bikes ? ' hidden' : ''}${compact ? ' compact' : ''}`}>
        <a href="#home" className="logo" onClick={go('home')} aria-label="Bikeville, home"><b>BIKE</b>VILLE</a>
        <nav ref={nav} aria-label="Main">
          <span className="pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} />
          {NAV.map(([id, name]) => (
            <span key={id} className="navi" onPointerEnter={id === 'bikes' ? enter : undefined} onPointerLeave={id === 'bikes' ? leave : undefined}>
              <a data-id={id} href={'#' + id} className={cur === id ? 'on' : ''} aria-current={cur === id ? 'true' : undefined} onClick={go(id)}>{name}</a>
              {id === 'bikes' && <button className="caret" aria-label="Show all bikes" aria-expanded={bikes} onClick={() => setBikes(!bikes)}>▾</button>}
            </span>
          ))}
        </nav>
        <button className="cartbtn" onClick={() => cart.open(true)} aria-label={`Cart, ${count} items`}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg>
          {count > 0 && <em key={count}>{count}</em>}
        </button>
        <button className="btn orange ride" onClick={go('contact')}><span>Test ride</span><i>→</i></button>
        <button className="burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? '✕' : '☰'}</button>
        <div className="progress" ref={line} />
      </header>
      {bikes && !menu && (
        <div className="bikepanel" onPointerEnter={enter} onPointerLeave={leave}>
          {BIKES.map((b) => (
            <button key={b.id} onClick={() => pick(b.id)}>
              <img src={asset(`bikes/${b.id}-3q.webp`)} alt="" loading="lazy" />
              <strong>{b.name}</strong><small>{rupees(b.price)}</small>
            </button>
          ))}
        </div>
      )}
      {menu && (
        <div className="sheet" role="dialog" aria-label="Menu">
          {NAV.map(([id, name], i) => <a key={id} href={'#' + id} onClick={go(id)}><small>0{i + 1}</small>{name}</a>)}
          <button className="btn orange" onClick={go('contact')}><span>Book a test ride</span><i>→</i></button>
        </div>
      )}
    </>
  );
}
