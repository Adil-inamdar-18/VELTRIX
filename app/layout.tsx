import type { Metadata } from 'next';
import '../src/styles/site.css';

export const metadata: Metadata = { title: 'VELTRIX MOTORS — ride in', description: 'VELTRIX MOTORS: a scroll-driven motorcycle showroom. Frontend demonstration with a fictional brand.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
