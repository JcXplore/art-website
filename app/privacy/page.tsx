import type { Metadata } from 'next'
import { siteConfig } from '@/lib/config'

export const metadata: Metadata = { title: 'Privacy' }

export default function PrivacyPage() {
  return (
    <main className="prose">
      <h1 className="display">Privacy</h1>
      <p className="prose__notice">Placeholder — replace before launch. This is not a real privacy policy.</p>
      <h2>What this page will say</h2>
      <p>
        The site owner should describe here which personal data {siteConfig.name} collects (account email, display name,
        handle, likes, cart contents, newsletter and checkout waitlist emails), why, how long it is kept, who it is
        shared with, and how people can ask for it to be corrected or deleted.
      </p>
      <p>Questions can be sent to {siteConfig.contactEmail}.</p>
    </main>
  )
}
