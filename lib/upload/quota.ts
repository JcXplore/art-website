import { siteConfig } from '@/lib/config'

/** Original + preview + thumbnail, estimated from the original's size. */
export const STORED_SIZE_FACTOR = 1.25

export function quotaCheck(usedBytes: number, incomingBytes: number): { ok: boolean; remaining: number } {
  const remaining = Math.max(0, siteConfig.artistStorageLimitBytes - usedBytes)
  return { ok: incomingBytes * STORED_SIZE_FACTOR < remaining, remaining }
}
