/**
 * Local demo data: ~16 generated abstract gradient studies for the three
 * seeded demo_ artists (supabase/seed.sql), plus a few likes. Removable: it
 * only touches demo_ accounts, and `npx supabase db reset` wipes it.
 *
 *   npm run seed:artworks
 *   (= npx tsx --conditions=react-server scripts/seed-artworks.ts)
 *
 * The react-server condition lets the script import the server-only admin client.
 * Skips if the demo artists already have artworks.
 */
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import sharp from 'sharp'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { renderDerivatives } from '@/lib/images/preview'
import { saveArtwork } from '@/lib/upload/store'
import { artworkFieldsSchema } from '@/lib/upload/validate'
import { MEDIUMS, STYLES } from '@/lib/taxonomy'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

const COUNT = 16
const PALETTES = [
  ['#F3EEE6', '#C9A27E', '#4E3D37'],
  ['#E2D6C0', '#8A6A4F', '#2B201C'],
  ['#F6F2EB', '#B5875F', '#6B5850'],
  ['#D9C6A5', '#7A4E3A', '#3F302B'],
  ['#EFE4D2', '#A6694B', '#2E3A3F'],
  ['#E8DCC8', '#5F7A6B', '#3F302B'],
]
const SIZES: [number, number][] = [
  [2400, 1800],
  [1800, 2400],
  [2000, 2000],
  [2400, 1600],
]

function studySvg(i: number, w: number, h: number): Buffer {
  const [a, b, c] = PALETTES[i % PALETTES.length]
  const angle = (i * 37) % 360
  const cx = 20 + ((i * 23) % 60)
  const cy = 20 + ((i * 41) % 60)
  const r = 18 + ((i * 7) % 25)
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs>
        <linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)">
          <stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>
        </linearGradient>
        <radialGradient id="r" cx="${cx}%" cy="${cy}%" r="${r}%">
          <stop offset="0" stop-color="${a}" stop-opacity=".85"/><stop offset="1" stop-color="${a}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <rect width="100%" height="100%" fill="url(#r)"/>
      <circle cx="${100 - cx}%" cy="${100 - cy}%" r="${r / 2}%" fill="${c}" fill-opacity=".18"/>
    </svg>`,
  )
}

async function main() {
  const admin = createAdminSupabase()
  const { data: artists, error } = await admin
    .from('profiles')
    .select('id, display_name, handle')
    .like('handle', 'demo\\_%')
    .order('handle')
  if (error) throw error
  if (!artists?.length) throw new Error('No demo_ artists found. Run `npx supabase db reset` first.')

  const ids = artists.map((a) => a.id)
  const { count } = await admin
    .from('artworks')
    .select('id', { count: 'exact', head: true })
    .in('artist_id', ids)
  if (count) {
    console.log(`Demo artists already have ${count} artworks; nothing to do.`)
    return
  }

  const created: { id: string; artistId: string }[] = []
  for (let i = 0; i < COUNT; i++) {
    const artist = artists[i % artists.length]
    const [w, h] = SIZES[i % SIZES.length]
    const original = await sharp(studySvg(i, w, h)).jpeg({ quality: 88 }).toBuffer()
    const status = (['for_sale', 'for_sale', 'price_on_request', 'not_for_sale'] as const)[i % 4]
    const fields = artworkFieldsSchema.parse({
      title: `Demo study ${String(i + 1).padStart(2, '0')}`,
      description: 'Generated demo artwork for local development. Not a real piece.',
      medium: MEDIUMS[i % MEDIUMS.length].value,
      styles: [STYLES[0].value, STYLES[(i % (STYLES.length - 1)) + 1].value].slice(0, 1 + (i % 2)),
      status,
      price: status === 'for_sale' ? 40 + ((i * 35) % 400) : undefined,
      watermark: i % 3 === 0 ? 'corner' : 'none',
    })

    const artworkId = randomUUID()
    const originalPath = `${artist.id}/${artworkId}.jpg`
    const up = await admin.storage.from('originals').upload(originalPath, original, { contentType: 'image/jpeg' })
    if (up.error) throw up.error
    const rendered = await renderDerivatives(original, {
      watermark: fields.watermark,
      artistName: artist.display_name,
    })
    await saveArtwork(admin, {
      userId: artist.id,
      artworkId,
      originalPath,
      originalBytes: original.length,
      rendered,
      fields,
    })
    created.push({ id: artworkId, artistId: artist.id })
    console.log(`  ${fields.title} → ${artist.handle}`)
  }

  // A few likes from the other demo artists, spread over the last few days.
  const likes = created.flatMap((art, i) =>
    artists
      .filter((a) => a.id !== art.artistId)
      .slice(0, i % 3)
      .map((a, j) => ({
        user_id: a.id,
        artwork_id: art.id,
        created_at: new Date(Date.now() - (i + j) * 6 * 3600 * 1000).toISOString(),
      })),
  )
  const { error: likeError } = await admin.from('likes').insert(likes)
  if (likeError) throw likeError
  console.log(`Seeded ${created.length} demo artworks and ${likes.length} likes.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
