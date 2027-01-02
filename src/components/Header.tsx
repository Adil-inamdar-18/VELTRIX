import React, { useEffect, useRef, useState } from 'react';
import { BIKES, NAV, rupees } from '../lib/data';
import { asset, cart, cartCount, goTo, openBike, sectionTop, useCart } from '../lib/app';

import { Img, tilt } from './Fx';

export default function Header() {
  const [cur, setCur] = useState('home');
  const [hidden, setHidden] = useState(false);
  const [compact, setCompact] = useState(false);
  const [bikes, setBikes] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pill, setPill] = useState({ x: 0, w: 0 });
  const bar = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null), line = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0), closeT = useRef(0), byHover = useRef(false);
  const caret = useRef<HTMLButtonElement>(null), burger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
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
      // each link sits in its own positioned wrapper, so add the wrapper's offset within the nav
      if (a) setPill({ x: a.parentElement!.offsetLeft + a.offsetLeft, w: a.offsetWidth });
    };
    // also fires when web fonts arrive and when the nav reappears after a small-screen layout
    const ro = new ResizeObserver(place);
    ro.observe(nav.current!);
    place();
    return () => ro.disconnect();
  }, [cur]);

  useEffect(() => {
    document.documentElement.classList.toggle('locked-menu', menu);
    const behind = document.querySelectorAll<HTMLElement>('main, .footer');
    behind.forEach((el) => { el.inert = menu; });
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menu) burger.current?.focus();
      else if (panel.current?.contains(document.activeElement)) caret.current?.focus();
      setMenu(false); setBikes(false);
    };
    addEventListener('keydown', esc);
    return () => { removeEventListener('keydown', esc); behind.forEach((el) => { el.inert = false; }); };
  }, [menu]);

  // crossing the breakpoint hides the control that opened a menu, so close it
  useEffect(() => {
    const wide = matchMedia('(min-width: 1101px)');
    const shut = () => { setMenu(false); setBikes(false); };
    wide.addEventListener('change', shut);
    return () => { wide.removeEventListener('change', shut); clearTimeout(closeT.current); };
  }, []);

  useEffect(() => {
    if (!bikes) return;
    const outside = (e: PointerEvent) => { if (!inDrop(e.target)) setBikes(false); };
    addEventListener('pointerdown', outside);
    return () => removeEventListener('pointerdown', outside);
  }, [bikes]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    holdUntil.current = performance.now() + 1700;
    setMenu(false); setBikes(false); setHidden(false);
    document.documentElement.classList.remove('locked-menu');
    goTo(id);
  };
  const inDrop = (t: EventTarget | null) => t instanceof Node && (!!panel.current?.contains(t) || !!caret.current?.parentElement?.contains(t));
  // hover is for mice only: a tap also fires pointerenter, which would open and then toggle shut
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(closeT.current);
    if (!bikes) { byHover.current = true; setBikes(true); }
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    closeT.current = window.setTimeout(() => { if (!panel.current?.querySelector(':focus-visible')) setBikes(false); }, 220);
  };
  const focusFirst = () => requestAnimationFrame(() => panel.current?.querySelector('button')?.focus());
  const toggle = (e: React.MouseEvent) => {
    clearTimeout(closeT.current);
    const open = !bikes || byHover.current; // a click on a hover-opened panel keeps it open
    byHover.current = false;
    setBikes(open);
    if (open && e.detail === 0) focusFirst(); // detail 0: pressed from the keyboard
  };
  const dropKeys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); byHover.current = false; setBikes(true); focusFirst(); }
    else if (e.key === 'Tab' && !e.shiftKey && bikes && e.target === caret.current) { e.preventDefault(); focusFirst(); }
  };
  // the panel sits outside the nav in the document, so join the two ends of the tab order
  const panelKeys = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = panel.current!.querySelectorAll('button');
    if (e.shiftKey && e.target === items[0]) { e.preventDefault(); caret.current?.focus(); }
    else if (!e.shiftKey && e.target === items[items.length - 1]) { e.preventDefault(); setBikes(false); nav.current?.querySelector<HTMLElement>('[data-id="riders"]')?.focus(); }
  };
  const blur = (e: React.FocusEvent) => { if (e.relatedTarget && !inDrop(e.relatedTarget)) setBikes(false); };
  const pick = (id: (typeof BIKES)[number]['id']) => { setBikes(false); setMenu(false); openBike(id); };

  return (
    <>
      <header ref={bar} className={`header${hidden && !menu && !bikes ? ' hidden' : ''}${compact ? ' compact' : ''}`}>
        <a href="#home" className="logo" onClick={go('home')} aria-label="VELTRIX MOTORS, home"><b>VELTRIX</b>MOTORS</a>
        <nav ref={nav} aria-label="Main">
          <span className="pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} />
          {NAV.map(([id, name]) => (
            <span key={id} className="navi" {...(id === 'bikes' && { onPointerEnter: enter, onPointerLeave: leave, onKeyDown: dropKeys, onBlur: blur })}>
              <a data-id={id} href={'#' + id} className={cur === id ? 'on' : ''} aria-current={cur === id ? 'true' : undefined} onClick={go(id)}>{name}</a>
              {id === 'bikes' && <button ref={caret} className="caret" aria-label="Show all bikes" aria-expanded={bikes} aria-controls={bikes ? 'bikepanel' : undefined} onClick={toggle}>▾</button>}
            </span>
          ))}
        </nav>
        <button className="cartbtn" onClick={() => cart.open(true)} aria-label={`Cart, ${count} items`}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg>
          {count > 0 && <em key={count}>{count}</em>}
        </button>
        <button className="btn orange ride" onClick={go('contact')}><span>Test ride</span><i>→</i></button>
        <button ref={burger} className="burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? '✕' : '☰'}</button>
        <div className="progress" ref={line} />
      </header>
      {bikes && !menu && (
        <div ref={(el) => {
          panel.current = el;
          const c = caret.current?.getBoundingClientRect();
          // offsetLeft ignores the opening scale and the -50% centring, so undo the latter
          if (el && c) el.style.setProperty('--ox', c.left + c.width / 2 - (el.offsetLeft - el.offsetWidth / 2) + 'px');
        }} id="bikepanel" className="bikepanel" role="group" aria-label="All bikes" onPointerEnter={enter} onPointerLeave={leave} onKeyDown={panelKeys} onBlur={blur}>
          {BIKES.map((b) => (
            <button key={b.id} {...tilt} onClick={() => pick(b.id)}>
              <Img src={asset(`bikes/${b.id}-3q.webp`)} alt="" loading="lazy" />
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
