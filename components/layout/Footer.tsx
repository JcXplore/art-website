'use client'

import { useState } from 'react'
import Link from 'next/link'
import { siteConfig } from '@/lib/config'
import { joinNewsletter } from '@/lib/newsletter/actions'
import styles from './Footer.module.css'

type Status = 'idle' | 'sending' | 'done' | 'invalid'

export function Footer() {
  const [status, setStatus] = useState<Status>('idle')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const email = String(new FormData(form).get('email') ?? '')
    setStatus('sending')
    const res = await joinNewsletter(email)
    if (res.ok) {
      setStatus('done')
      form.reset()
    } else {
      setStatus('invalid')
    }
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.columns}>
        <section>
          <h2 className="label">E-mail</h2>
          <a href={`mailto:${siteConfig.contactEmail}`} className={styles.link}>
            {siteConfig.contactEmail}
          </a>
        </section>
        <section>
          <h2 className="label">Social</h2>
          <a href={siteConfig.social.instagram} className={styles.link} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
          <a href={siteConfig.social.whatsapp} className={styles.link} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </section>
        <section>
          <h2 className="label">Newsletter</h2>
          <form onSubmit={onSubmit} className={styles.form} noValidate>
            <label className="visually-hidden" htmlFor="newsletter-email">
              Newsletter sign-up
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Your email"
              required
              aria-invalid={status === 'invalid'}
              aria-describedby="newsletter-status"
              className={styles.input}
            />
            <button type="submit" className="btn btn--solid" disabled={status === 'sending'}>
              Send
            </button>
          </form>
          <p id="newsletter-status" className={styles.status} role="status">
            {status === 'done' && 'Thank you. You are on the list.'}
            {status === 'invalid' && 'Enter a valid email address.'}
          </p>
        </section>
      </div>
      <div className={styles.bottom}>
        <span>
          © {new Date().getFullYear()} {siteConfig.name}
        </span>
        <Link href="/privacy" className={styles.link}>
          Privacy policy
        </Link>
        <Link href="/terms" className={styles.link}>
          Terms of use
        </Link>
        {siteConfig.music && (
          <span className={styles.credit}>
            Music: {siteConfig.music.credit} (
            <a href={siteConfig.music.licenseUrl} className={styles.link} target="_blank" rel="noopener noreferrer">
              licence
            </a>
            )
          </span>
        )}
      </div>
    </footer>
  )
}
