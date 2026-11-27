import { siteConfig } from '@/lib/config'

const MB = 1024 * 1024

export const formatMB = (bytes: number) => {
  const mb = bytes / MB
  return `${mb >= 10 || Number.isInteger(mb) ? Math.round(mb) : mb.toFixed(1)} MB`
}

export const limitMB = formatMB(siteConfig.artistStorageLimitBytes)
