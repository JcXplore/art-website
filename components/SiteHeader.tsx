import Link from 'next/link'
import { siteConfig } from '@/lib/config'
import { getCurrentUser } from '@/lib/supabase/server'

export async function SiteHeader() {
  const user = await getCurrentUser()
  return (
    <header className="site-header">
      <Link href="/" className="label">
        {siteConfig.name}
      </Link>
      <nav className="site-header__nav">
        {user ? (
          <>
            <span className="label">{user.displayName}</span>
            <form action="/auth/sign-out" method="post">
              <button type="submit" className="label site-header__link">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <Link href="/sign-in" className="label">
            Sign in
          </Link>
        )}
      </nav>
    </header>
  )
}
