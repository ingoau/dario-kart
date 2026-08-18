import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Dario Kart 8 Deluxe',
  description: 'A playable 3D kart racer on the Rainbow Cup circuit.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
