/**
 * Demo content: real public-domain paintings from the Art Institute of
 * Chicago's open-access collection (CC0), so the gallery isn't empty before
 * artists join. Each painter gets a clearly-labelled demo profile, every work
 * is credited "Public domain — Art Institute of Chicago" and marked not for
 * sale. Images go through the normal upload pipeline (private original,
 * public preview + thumbnail).
 *
 *   npm run seed:public-domain
 *   (= npx tsx --conditions=react-server scripts/seed-public-domain.ts)
 *
 * Uses NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (from .env.local
 * locally). Safe to re-run: works already present are skipped.
 * Removal: delete the pd_* users in Supabase Auth (profiles and artworks
 * cascade) and their folders in the `originals` and `previews` buckets.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { renderDerivatives } from '@/lib/images/preview'
import { saveArtwork } from '@/lib/upload/store'
import { artworkFieldsSchema } from '@/lib/upload/validate'
import type { Style } from '@/lib/supabase/types'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

const API = 'https://api.artic.edu/api/v1/artworks'
const IIIF = 'https://www.artic.edu/iiif/2'
const HEADERS = { 'AIC-User-Agent': 'genesis-art-gallery-demo' }

/** Art Institute of Chicago artwork ids, with the styles we file them under. */
const WORKS: { id: number; styles: Style[] }[] = [
  { id: 8991, styles: ['abstract'] }, // Kandinsky, Improvisation No. 30 (Cannons), 1913
  { id: 16568, styles: ['botanical', 'landscape'] }, // Monet, Water Lilies, 1906
  { id: 109938, styles: ['landscape', 'dark'] }, // Turner, Valley of Aosta: Snowstorm…, 1836–37
  { id: 8987, styles: ['abstract'] }, // Kandinsky, Painting with Green Center, 1913
  { id: 56905, styles: ['landscape', 'minimal'] }, // Whistler, Nocturne: Blue and Gold, 1872
  { id: 97933, styles: ['abstract', 'botanical'] }, // Monet, Water Lily Pond, 1917–19
  { id: 110982, styles: ['botanical'] }, // Redon, Still Life with Flowers, 1905
  { id: 20701, styles: ['landscape', 'architectural'] }, // Monet, Waterloo Bridge, Sunlight Effect, 1903
  { id: 8980, styles: ['landscape', 'abstract'] }, // Kandinsky, Landscape with Two Poplars, 1912
  { id: 4796, styles: ['landscape'] }, // Turner, Fishing Boats with Hucksters…, 1837–38
  { id: 87088, styles: ['landscape', 'botanical'] }, // Monet, Water Lily Pond, 1900
  { id: 64715, styles: ['landscape'] }, // Inness, After a Summer Shower, 1894
]

type AicArtwork = {
  id: number
  title: string
  artist_title: string | null
  date_display: string | null
  medium_display: string | null
  image_id: string | null
  is_public_domain: boolean
}

const slug = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 27)

async function fetchWork(id: number): Promise<AicArtwork> {
  const fields = 'id,title,artist_title,date_display,medium_display,image_id,is_public_domain'
  const res = await fetch(`${API}/${id}?fields=${fields}`, { headers: HEADERS })
  if (!res.ok) throw new Error(`AIC ${id}: HTTP ${res.status}`)
  return (await res.json()).data as AicArtwork
}

async function fetchImage(imageId: string): Promise<Buffer> {
  // 1686 px wide is the size the museum recommends for full-width use.
  const res = await fetch(`${IIIF}/${imageId}/full/1686,/0/default.jpg`, { headers: HEADERS })
  if (!res.ok) throw new Error(`AIC image ${imageId}: HTTP ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

async function ensurePainter(admin: ReturnType<typeof createAdminSupabase>, name: string) {
  const handle = `pd_${slug(name)}`
  const { data: existing } = await admin.from('profiles').select('id, display_name').eq('handle', handle).maybeSingle()
  if (existing) return existing
  const { data, error } = await admin.auth.admin.createUser({
    email: `${handle}@public-domain.invalid`,
    password: randomBytes(24).toString('base64url'),
    email_confirm: true,
    user_metadata: { handle, display_name: name },
  })
  if (error || !data.user) throw error ?? new Error(`could not create ${handle}`)
  await admin
    .from('profiles')
    .update({
      bio: `Public-domain works by ${name} from the Art Institute of Chicago's open-access collection, shown as demo content. This is not the artist's own account.`,
      links: [{ label: 'Art Institute of Chicago', url: 'https://www.artic.edu/collection' }],
    })
    .eq('id', data.user.id)
  return { id: data.user.id, display_name: name }
}

async function main() {
  const admin = createAdminSupabase()
  let added = 0
  for (const { id, styles } of WORKS) {
    const work = await fetchWork(id)
    if (!work.is_public_domain || !work.image_id || !work.artist_title) {
      console.log(`  skip ${id}: not public domain or no image`)
      continue
    }
    const painter = await ensurePainter(admin, work.artist_title)
    const title = work.title.slice(0, 120)
    const description = [
      `${work.artist_title}${work.date_display ? `, ${work.date_display}` : ''}.`,
      work.medium_display ? `${work.medium_display}.` : '',
      'Public domain — Art Institute of Chicago (open access), shown as demo content.',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 2000)
    // Same painter + title + date = the same work (Monet has two "Water Lily Pond"s).
    const { count } = await admin
      .from('artworks')
      .select('id', { count: 'exact', head: true })
      .eq('artist_id', painter.id)
      .eq('title', title)
      .eq('description', description)
    if (count) {
      console.log(`  already there: ${title} (${work.date_display})`)
      continue
    }

    const original = await fetchImage(work.image_id)
    const fields = artworkFieldsSchema.parse({
      title,
      description,
      medium: 'other',
      styles,
      status: 'not_for_sale',
      watermark: 'none',
    })

    const artworkId = randomUUID()
    const originalPath = `${painter.id}/${artworkId}.jpg`
    const up = await admin.storage.from('originals').upload(originalPath, original, { contentType: 'image/jpeg' })
    if (up.error) throw up.error
    const rendered = await renderDerivatives(original, { watermark: 'none', artistName: painter.display_name })
    await saveArtwork(admin, {
      userId: painter.id,
      artworkId,
      originalPath,
      originalBytes: original.length,
      rendered,
      fields,
    })
    added++
    console.log(`  ${work.artist_title} — ${title}`)
  }
  console.log(`Added ${added} public-domain works.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
