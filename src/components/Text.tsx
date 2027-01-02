import React, { useEffect, useRef } from 'react';
import { isTouch, reduced } from '../lib/app';

/** Heavy narrow headline. Letters climb in; the last word widens; letters near the cursor open up
    while their neighbours give up the same room, so the word never changes size. Transform only. */
export function Headline({ text, as: Tag = 'h2', className = '' }: { text: string; as?: 'h1' | 'h2' | 'h3'; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const words = text.split(' ');
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver((e) => el.classList.toggle('in', e[0].isIntersecting), { threshold: 0.4 });
    io.observe(el);
    if (isTouch() || reduced()) return () => io.disconnect();
    let raf = 0, mx = 0, my = 0;
    const apply = () => {
      raf = 0;
      el.querySelectorAll<HTMLElement>('.w').forEach((word, wi, all) => {
        const letters = [...word.querySelectorAll<HTMLElement>('.l')];
        const box = word.getBoundingClientRect();
        const widths = letters.map((l) => l.offsetWidth);
        const total = widths.reduce((a, b) => a + b, 0) || 1;
        let acc = 0;
        const s = letters.map((l, i) => {
          const cx = box.left + acc + widths[i] / 2; acc += widths[i];
          const near = Math.exp(-(((cx - mx) ** 2 + (box.top + box.height / 2 - my) ** 2) / (box.height * box.height * 0.7)));
          const rest = wi === all.length - 1 ? 0.78 + 0.5 * Math.pow(i / Math.max(1, letters.length - 1), 1.5) : 1;
          l.style.color = near > 0.45 ? 'var(--hot)' : '';
          return rest + near * 0.55;
        });
        const k = total / s.reduce((a, v, i) => a + v * widths[i], 0);
        let x = 0, o = 0;
        letters.forEach((l, i) => {
          const w = widths[i] * s[i] * k;
          l.style.transform = `translateX(${x + w / 2 - (o + widths[i] / 2)}px) scaleX(${s[i] * k})`;
          x += w; o += widths[i];
        });
      });
    };
    const move = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; if (!raf && el.classList.contains('in')) raf = requestAnimationFrame(apply); };
    window.addEventListener('pointermove', move, { passive: true });
    const t = window.setTimeout(apply, 1200);
    return () => { io.disconnect(); window.removeEventListener('pointermove', move); clearTimeout(t); cancelAnimationFrame(raf); };
  }, [text]);
  let n = 0;
  return (
    <Tag ref={ref} className={'headline ' + className} aria-label={text}>
      {words.map((w, i) => (
        <React.Fragment key={i}>
          <span className="w" aria-hidden="true">{[...w].map((c, j) => <span className="l" key={j}><span style={{ transitionDelay: n++ * 26 + 'ms' }}>{c}</span></span>)}</span>
          {i < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/** Each digit is a drum that spins to its value. */
export function Odometer({ value }: { value: string }) {
  return (
    <span className="odo" role="text" aria-label={value}>
      {[...value].map((c, i) => /\d/.test(c)
        ? <span className="drum" aria-hidden="true" key={value.length - i}><span style={{ transform: `translateY(${-Number(c)}em)` }}>{'0123456789'.split('').map((d) => <i key={d}>{d}</i>)}</span></span>
        : <span aria-hidden="true" key={'c' + (value.length - i)}>{c}</span>)}
    </span>
  );
}

export function Button({ children, kind = 'orange', onClick, className = '', onPointerLeave, ...rest }: { children: React.ReactNode; kind?: 'orange' | 'light' | 'dark'; onClick?: () => void; className?: string } & Record<string, any>) {
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const c = (v: number) => Math.max(-9, Math.min(9, v * 0.22));
    if (reduced()) return;
    e.currentTarget.style.translate = `${c(e.clientX - r.left - r.width / 2)}px ${c(e.clientY - r.top - r.height / 2)}px`;
  };
  return (
    <button type="button" className={`btn ${kind} ${className}`} onClick={onClick} onPointerMove={move} onPointerLeave={(e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.style.translate = ''; onPointerLeave?.(e); }} {...rest}>
      <span>{children}</span>
      <i aria-hidden="true">→</i>
    </button>
  );
}