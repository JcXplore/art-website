import type { Metadata } from 'next'
import { siteConfig } from '@/lib/config'

export const metadata: Metadata = { title: 'Terms' }

export default function TermsPage() {
  return (
    <main className="prose">
      <h1 className="display">Terms</h1>
      <p className="prose__notice">Placeholder — replace before launch. These are not real terms of service.</p>
      <h2>What this page will say</h2>
      <p>
        The site owner should describe here the rules for using {siteConfig.name}: who owns uploaded artwork and what
        licence the gallery needs to display it, what may not be uploaded, how reports are handled, and how buying will
        work once checkout opens.
      </p>
      <p>Questions can be sent to {siteConfig.contactEmail}.</p>
    </main>
  )
}
