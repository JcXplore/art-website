import { useId } from 'react'
import { siteConfig } from '@/lib/config'
import { formatMB, limitMB } from '@/lib/format'

/** "X MB of 150 MB used" with a bar; the server's artist_storage_used is the source. */
export function StorageMeter({ usedBytes }: { usedBytes: number }) {
  const id = useId()
  const pct = Math.min(100, (usedBytes / siteConfig.artistStorageLimitBytes) * 100)
  return (
    <div className="upload__meter">
      <span className="label" id={id}>
        {formatMB(usedBytes)} of {limitMB} used
      </span>
      <div
        className="upload__meter-bar"
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={siteConfig.artistStorageLimitBytes}
        aria-valuenow={usedBytes}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
