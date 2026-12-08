import type { Metadata, Viewport } from 'next'
import { Public_Sans, Great_Vibes, Cormorant_Garamond } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'
import { AppShell } from '@/components/layout/app-shell'

const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-public-sans' })

const greatVibes = Great_Vibes({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-great-vibes',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
})

export const metadata: Metadata = {
  title: 'Ricardo Augusto Semijóias — Sistema de Gestão',
  description: 'Sistema de gestão da loja Ricardo Augusto Semijóias',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${publicSans.variable} ${greatVibes.variable} ${cormorant.variable} h-full`}>
      <body className="h-full antialiased">
        <Providers>
          <AppShell>
            {children}
          </AppShell>
        </Providers>
      </body>
    </html>
  )
}
