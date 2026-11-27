/**
 * One-off: builds the two committed hero images from the Wikimedia original.
 *
 *   curl -A "<descriptive user agent>" -o /some/scratch/adam.jpg \
 *     'https://upload.wikimedia.org/wikipedia/commons/5/5b/Michelangelo_-_Creation_of_Adam_%28cropped%29.jpg'
 *   npx tsx scripts/make-hero-images.ts /some/scratch/adam.jpg
 *
 * The original (~2 MB) is not committed. See public/images/CREDITS.md.
 */
import sharp from 'sharp'

const src = process.argv[2]
if (!src) throw new Error('usage: tsx scripts/make-hero-images.ts <original.jpg>')

// The gap between the two fingertips, as a fraction of the original.
const GAP = { x: 0.377, y: 0.45 }
const CROP_WIDTH = 0.48
const ASPECT = 2.22

async function main() {
  const { width = 0, height = 0 } = await sharp(src).metadata()
  const w = Math.round(width * CROP_WIDTH)
  const h = Math.round(w / ASPECT)
  const left = Math.min(Math.max(0, Math.round(width * GAP.x - w / 2)), width - w)
  const top = Math.min(Math.max(0, Math.round(height * GAP.y - h / 2)), height - h)

  await sharp(src).resize({ width: 2000 }).jpeg({ quality: 80, mozjpeg: true }).toFile('public/images/creation-of-adam.jpg')
  await sharp(src)
    .extract({ left, top, width: w, height: h })
    .resize({ width: 2400 })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile('public/images/creation-of-adam-hands.jpg')

  console.log(`original ${width}x${height}; hands crop ${w}x${h} at ${left},${top}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
