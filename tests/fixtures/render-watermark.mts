// Renders a corner-watermarked preview, writes its bottom-right corner (raw
// RGB) to the file named by argv[2] and prints whether a watermark was drawn.
// Run in a child process so the test can control FONTCONFIG_FILE (e.g. an
// empty font set, like a serverless host with no system fonts).
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { renderDerivatives } from '@/lib/images/preview'

async function main() {
  const input = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: '#3366aa' } })
    .jpeg()
    .toBuffer()
  const plain = await renderDerivatives(input, { watermark: 'none', artistName: 'Ada Lovelace' })
  const marked = await renderDerivatives(input, { watermark: 'corner', artistName: 'Ada Lovelace' })
  const corner = (buf: Buffer) =>
    sharp(buf).extract({ left: 1200, top: 900, width: 400, height: 300 }).raw().toBuffer()
  const [a, b] = await Promise.all([corner(plain.preview), corner(marked.preview)])
  writeFileSync(process.argv[2], b)
  process.stdout.write(JSON.stringify({ drawn: !a.equals(b) }))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
