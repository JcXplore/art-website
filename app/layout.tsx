import type { Metadata } from 'next'
import { Italiana, Cormorant_Garamond, Syncopate } from 'next/font/google'
import { siteConfig } from '@/lib/config'
import { SiteHeader } from '@/components/SiteHeader'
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
  title: siteConfig.name,
  description: siteConfig.description,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${label.variable}`}>
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  )
}
