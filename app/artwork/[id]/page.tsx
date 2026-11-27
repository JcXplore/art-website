import { notFound } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'

// Minimal placeholder so uploads have somewhere to land; Task 10 replaces
// this with the full artwork page (preview, share metadata, report).
export default async function ArtworkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createServerSupabase()
  const { data: art } = await supabase
    .from('artwork_cards')
    .select('title, artist_name')
    .eq('id', id)
    .maybeSingle()
  if (!art) notFound()
  return (
    <main className="upload">
      <h1 className="display upload__title">{art.title}</h1>
      <p className="label">by {art.artist_name}</p>
    </main>
  )
}
