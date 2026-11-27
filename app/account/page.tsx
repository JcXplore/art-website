import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { StorageMeter } from '@/components/account/StorageMeter'
import { getArtistByHandle } from '@/lib/data/artists'
import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { AccountNav } from './AccountNav'
import { ProfileForm } from './ProfileForm'
import css from './account.module.css'

export const metadata: Metadata = { title: 'Your account' }

export default async function AccountPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in?next=%2Faccount')
  const supabase = await createServerSupabase()
  const [profile, { data: used }] = await Promise.all([
    getArtistByHandle(user.handle),
    supabase.rpc('artist_storage_used', { p_user: user.id }),
  ])
  if (!profile) redirect('/sign-in?next=%2Faccount')

  return (
    <main className={css.page}>
      <h1 className="display">Your account</h1>
      <AccountNav current="/account" />

      <section className={css.section} aria-labelledby="profile-title">
        <h2 id="profile-title" className={`display ${css.sectionTitle}`}>
          Profile
        </h2>
        <p className={css.intro}>
          This is what visitors see on{' '}
          <Link href={`/artists/${profile.handle}`} className={css.links}>
            your public profile
          </Link>
          .
        </p>
        <ProfileForm
          initial={{
            displayName: profile.displayName,
            bio: profile.bio ?? '',
            links: profile.links,
            avatarUrl: profile.avatarUrl,
          }}
        />
      </section>

      <section className={css.section} aria-labelledby="storage-title">
        <h2 id="storage-title" className={`display ${css.sectionTitle}`}>
          Storage
        </h2>
        <StorageMeter usedBytes={Number(used ?? 0)} />
      </section>
    </main>
  )
}
