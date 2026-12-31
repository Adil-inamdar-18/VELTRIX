import type { Metadata } from 'next';
import '../src/styles/site.css';

export const metadata: Metadata = { title: 'Bikeville — ride in', description: 'A scroll-driven motorcycle showroom. Frontend demonstration with a fictional brand.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
