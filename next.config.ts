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
  // The watermark font is read from disk at runtime; ship it with every server function.
  outputFileTracingIncludes: { '/**': ['./assets/fonts/**'] },
}

export default nextConfig
