import type { NextConfig } from 'next'

type Pattern = { protocol: 'http' | 'https'; hostname: string; port?: string; pathname: string }

const storagePath = '/storage/v1/object/public/**'

function storagePatterns(): Pattern[] {
  const patterns: Pattern[] = [
    { protocol: 'http', hostname: 'localhost', port: '54321', pathname: storagePath },
    { protocol: 'http', hostname: '127.0.0.1', port: '54321', pathname: storagePath },
  ]
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (raw) {
    try {
      const u = new URL(raw)
      patterns.push({
        protocol: u.protocol === 'https:' ? 'https' : 'http',
        hostname: u.hostname,
        ...(u.port ? { port: u.port } : {}),
        pathname: storagePath,
      })
    } catch {
      // ignore a malformed URL; the local patterns remain
    }
  }
  return patterns
}

const nextConfig: NextConfig = {
  images: { remotePatterns: storagePatterns() },
  // Avatars (≤ 2 MB) are posted to a server action; the default limit is 1 MB.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  // Files the bundler's tracer misses, shipped with every server function:
  // - the watermark font, read from disk at runtime;
  // - sharp's native binary and libvips, which sharp loads via a dynamic require
  //   the tracer can't follow (without them sharp fails to load on Vercel).
  outputFileTracingIncludes: {
    '/**': [
      './assets/fonts/**',
      './node_modules/@img/sharp-linux-x64/**',
      './node_modules/@img/sharp-libvips-linux-x64/**',
    ],
  },
}

export default nextConfig
