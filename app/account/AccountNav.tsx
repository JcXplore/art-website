import Link from 'next/link'
import css from './account.module.css'

const LINKS = [
  { href: '/account', label: 'Profile' },
  { href: '/account/artworks', label: 'My artworks' },
  { href: '/account/liked', label: 'Liked' },
  { href: '/upload', label: 'Upload' },
] as const

export function AccountNav({ current }: { current: (typeof LINKS)[number]['href'] }) {
  return (
    <nav aria-label="Account" className={css.nav}>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.href === current ? 'page' : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  )
}
