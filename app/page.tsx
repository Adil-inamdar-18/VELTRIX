'use client';
import dynamic from 'next/dynamic';

// The site is scroll- and WebGL-driven, so it renders in the browser only.
const App = dynamic(() => import('../src/App'), { ssr: false });

export default function Page() {
  return <App />;
}
