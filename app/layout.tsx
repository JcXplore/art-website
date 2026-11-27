import type { Metadata } from 'next'
import { Italiana, Cormorant_Garamond, Syncopate } from 'next/font/google'
import { siteConfig } from '@/lib/config'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { CartProvider } from '@/lib/cart/CartProvider'
import { getCurrentUser } from '@/lib/supabase/server'
import './globals.css'

const display = Italiana({ weight: '400', subsets: ['latin'], variable: '--font-display' })
const body = Cormorant_Garamond({
  weight: ['300', '400'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-body',
})
const label = Syncopate({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-label' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: siteConfig.name,
  description: siteConfig.description,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${label.variable}`}>
      <body>
        <CartProvider userId={user?.id ?? null}>
          <Header user={user} />
          {children}
          <Footer />
        </CartProvider>
      </body>
    </html>
  )
}
