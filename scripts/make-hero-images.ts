/**
 * One-off: builds the committed hero images from the Wikimedia original:
 * the full painting, the hands crop for the hero, and the continuation below
 * the hands crop (same columns, same scale) that the featured gallery uses so
 * the painting reads as one image running down the page.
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
  // Everything below the hands crop, scaled exactly like it (2400 px for `w` columns).
  const below = height - (top + h)
  await sharp(src)
    .extract({ left, top: top + h, width: w, height: below })
    .resize({ width: 2400 })
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile('public/images/creation-of-adam-below.jpg')

  console.log(`original ${width}x${height}; hands crop ${w}x${h} at ${left},${top}; below ${w}x${below}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
