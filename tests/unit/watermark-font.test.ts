// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const tsx = path.resolve('node_modules/.bin/tsx')
const script = path.resolve('tests/fixtures/render-watermark.mts')
const dir = mkdtempSync(path.join(tmpdir(), 'watermark-'))

function render(tag: string, env: Record<string, string>): { drawn: boolean; corner: Buffer } {
  const out = path.join(dir, `${tag}.raw`)
  const { drawn } = JSON.parse(execFileSync(tsx, [script, out], { env: { ...process.env, ...env }, encoding: 'utf8' }))
  return { drawn, corner: readFileSync(out) }
}

/** Share of pixels whose channels differ by more than a little (hinting may shift a few). */
function differingShare(a: Buffer, b: Buffer): number {
  let n = 0
  for (let i = 0; i < a.length; i += 3) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) n++
  }
  return n / (a.length / 3)
}

describe('watermark font', () => {
  it('draws the same watermark with no system fonts (as on a serverless host)', () => {
    const conf = path.join(dir, 'fonts.conf')
    writeFileSync(
      conf,
      `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">\n` +
        `<fontconfig><cachedir>${dir}</cachedir></fontconfig>\n`,
    )
    const withSystemFonts = render('system', {})
    const withoutFonts = render('none', { FONTCONFIG_FILE: conf })
    expect(withSystemFonts.drawn).toBe(true)
    expect(withoutFonts.drawn).toBe(true)
    // The bundled font is used either way, so the corners match (allowing for
    // a pixel of hinting difference from the host's font settings).
    expect(differingShare(withoutFonts.corner, withSystemFonts.corner)).toBeLessThan(0.002)
  }, 30_000)
})
