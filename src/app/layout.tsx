import './globals.css'
import type { Metadata } from 'next'

// No next/font import needed — fonts are loaded via @import in globals.css

export const metadata: Metadata = {
  title: 'Dott.ssa Giada Marinaro | Biologa Nutrizionista · Milano & Carugate',
  description: 'Percorsi nutrizionali personalizzati, nutrizione clinica e sportiva a Milano e Carugate.',
  keywords: 'nutrizionista, Milano, Carugate, Giada Marinaro, dieta, nutrizione clinica, alimentazione, prenotazioni online',
  authors: [{ name: 'Dott.ssa Giada Marinaro' }],
  robots: 'index, follow',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: 'Dott.ssa Giada Marinaro | Biologa Nutrizionista · Milano & Carugate',
    description: 'Percorsi nutrizionali personalizzati, nutrizione clinica e sportiva a Milano e Carugate.',
    type: 'website',
    locale: 'it_IT',
    siteName: 'Dott.ssa Giada Marinaro',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dott.ssa Giada Marinaro | Biologa Nutrizionista · Milano & Carugate',
    description: 'Percorsi nutrizionali personalizzati, nutrizione clinica e sportiva a Milano e Carugate.',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="it">
      {/* Remove the inter.className — body font is set in globals.css */}
      <body>
        {children}
      </body>
    </html>
  )
}

