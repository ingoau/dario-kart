import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dario Kart 8 Deluxe',
  description: 'A playable 3D kart racer on the Rainbow Cup circuit.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>{children}</body>
    </html>
  )
}
