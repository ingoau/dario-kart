import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dario Kart 8 Deluxe',
  description:
    'A 3D arcade kart racer featuring 3 circuits, 3-tier drift mini-turbos, Mario Kart items, ramp tricks, and the Rainbow Cup Grand Prix.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#060016',
};

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
