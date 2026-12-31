import React, { useEffect, useState } from 'react';
import { reduced } from '../lib/app';
import { warmBikes } from '../engine/bike';

export default function Preloader() {
  const [state, set] = useState<'on' | 'out' | 'gone'>('on');
  useEffect(() => {
    document.documentElement.classList.add('loading');
    warmBikes();
    const out = window.setTimeout(() => { set('out'); document.documentElement.classList.remove('loading'); }, reduced() ? 100 : 1900);
    const gone = window.setTimeout(() => set('gone'), reduced() ? 150 : 2500);
    return () => { clearTimeout(out); clearTimeout(gone); document.documentElement.classList.remove('loading'); };
  }, []);
  if (state === 'gone') return null;
  return (
    <div className={'preloader ' + state} aria-hidden="true">
      <div className="pre-logo"><b>VELTRIX</b><span>MOTORS</span></div>
      <div className="pre-road" />
    </div>
  );
}