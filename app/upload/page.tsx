import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { UploadForm } from './UploadForm'

export const metadata: Metadata = { title: 'Upload artwork' }

export default async function UploadPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in?next=%2Fupload')
  const supabase = await createServerSupabase()
  const { data: used } = await supabase.rpc('artist_storage_used', { p_user: user.id })

  return (
    <main className="upload">
      <h1 className="display upload__title">Upload artwork</h1>
      <p className="upload__intro">Your work goes live in the gallery as soon as you publish it.</p>
      <UploadForm usedBytes={Number(used ?? 0)} />
    </main>
  )
}
