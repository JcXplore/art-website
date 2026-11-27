'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { siteConfig } from '@/lib/config'
import { MEDIUMS, STYLES } from '@/lib/taxonomy'
import { createBrowserSupabase } from '@/lib/supabase/client'
import { createUploadTarget, finalizeArtwork } from '@/lib/upload/actions'
import { quotaCheck } from '@/lib/upload/quota'
import { artworkFieldsSchema, fieldErrorsOf, validateFileMeta } from '@/lib/upload/validate'
import type { ArtworkStatus, Style, WatermarkMode } from '@/lib/supabase/types'
import { FileDrop } from './FileDrop'
import { fileMessages, formatMB, limitMB, serverMessages } from './messages'

type Stage = 'idle' | 'uploading' | 'processing' | 'done'

const STATUSES: { value: ArtworkStatus; label: string }[] = [
  { value: 'for_sale', label: 'For sale' },
  { value: 'price_on_request', label: 'Price on request' },
  { value: 'not_for_sale', label: 'Not for sale' },
]
const WATERMARKS: { value: WatermarkMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'corner', label: 'Faint name in corner' },
]

/** Checks what can be checked in the browser; the server re-checks everything. */
async function checkFile(file: File, usedBytes: number): Promise<string | null> {
  const meta = validateFileMeta({ type: file.type, size: file.size })
  if (!meta.ok) return meta.error === 'too_large' ? fileMessages.too_large(file.size) : fileMessages.unsupported_type
  const quota = quotaCheck(usedBytes, file.size)
  if (!quota.ok) return fileMessages.quota(quota.remaining)
  try {
    const bitmap = await createImageBitmap(file)
    const longSide = Math.max(bitmap.width, bitmap.height)
    bitmap.close()
    if (longSide < siteConfig.uploadMinLongSide) return fileMessages.too_small(longSide)
  } catch {
    return fileMessages.unreadable
  }
  return null
}

export function UploadForm({ usedBytes }: { usedBytes: number }) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [medium, setMedium] = useState('')
  const [styles, setStyles] = useState<Style[]>([])
  const [status, setStatus] = useState<ArtworkStatus>('for_sale')
  const [price, setPrice] = useState('')
  const [watermark, setWatermark] = useState<WatermarkMode>('none')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>('idle')
  const busy = stage !== 'idle'

  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl])

  async function chooseFile(next: File) {
    setFormError(null)
    const problem = await checkFile(next, usedBytes)
    setFileError(problem)
    setFile(problem ? null : next)
    setPreviewUrl(problem ? null : URL.createObjectURL(next))
  }

  function toggleStyle(s: Style) {
    setStyles((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const fields = { title, description, medium, styles, status, price, watermark }
    const parsed = artworkFieldsSchema.safeParse(fields)
    setErrors(parsed.success ? {} : fieldErrorsOf(parsed.error))
    if (!file) setFileError('Choose an image to upload.')
    if (!parsed.success || !file) return

    setStage('uploading')
    try {
      const target = await createUploadTarget({ type: file.type, size: file.size })
      if (!target.ok) throw new Error(target.error)
      const { error } = await createBrowserSupabase()
        .storage.from('originals')
        .uploadToSignedUrl(target.path, target.token, file, { contentType: file.type })
      if (error) throw new Error('upload_failed')

      setStage('processing')
      const result = await finalizeArtwork({ artworkId: target.artworkId, path: target.path, fields })
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors)
        throw new Error(result.error)
      }
      setStage('done')
      router.push(`/artwork/${result.id}`)
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unknown'
      setFormError(serverMessages[code] ?? serverMessages.unknown)
      setStage('idle')
    }
  }

  const usedPct = Math.min(100, (usedBytes / siteConfig.artistStorageLimitBytes) * 100)
  const err = (k: string) =>
    errors[k] ? (
      <span id={`err-${k}`} className="upload__error">
        {errors[k]}
      </span>
    ) : null
  const described = (k: string) => (errors[k] ? `err-${k}` : undefined)

  return (
    <form className="upload__form" onSubmit={onSubmit} noValidate>
      <div className="upload__meter">
        <span className="label" id="storage-label">
          {formatMB(usedBytes)} of {limitMB} used
        </span>
        <div
          className="upload__meter-bar"
          role="meter"
          aria-labelledby="storage-label"
          aria-valuemin={0}
          aria-valuemax={siteConfig.artistStorageLimitBytes}
          aria-valuenow={usedBytes}
        >
          <span style={{ width: `${usedPct}%` }} />
        </div>
      </div>

      <FileDrop
        previewUrl={previewUrl}
        fileName={file?.name ?? null}
        error={fileError}
        disabled={busy}
        onFile={chooseFile}
      />

      <fieldset className="upload__fields" disabled={busy}>
        <label className="upload__field">
          <span className="label">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            aria-invalid={!!errors.title}
            aria-describedby={described('title')}
          />
          {err('title')}
        </label>

        <label className="upload__field">
          <span className="label">Description (optional)</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            rows={4}
            aria-invalid={!!errors.description}
            aria-describedby={described('description')}
          />
          {err('description')}
        </label>

        <label className="upload__field">
          <span className="label">Medium</span>
          <select
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            required
            aria-invalid={!!errors.medium}
            aria-describedby={described('medium')}
          >
            <option value="" disabled>
              Choose a medium
            </option>
            {MEDIUMS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          {err('medium')}
        </label>

        <fieldset className="upload__group" aria-describedby={described('styles')}>
          <legend className="label">
            Styles — up to {siteConfig.maxStyles} ({styles.length} chosen)
          </legend>
          <div className="upload__chips">
            {STYLES.map((s) => {
              const checked = styles.includes(s.value)
              return (
                <label key={s.value} className="upload__check">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && styles.length >= siteConfig.maxStyles}
                    onChange={() => toggleStyle(s.value)}
                  />
                  <span>{s.label}</span>
                </label>
              )
            })}
          </div>
          {err('styles')}
        </fieldset>

        <fieldset className="upload__group">
          <legend className="label">Status</legend>
          {STATUSES.map((s) => (
            <label key={s.value} className="upload__check">
              <input
                type="radio"
                name="status"
                value={s.value}
                checked={status === s.value}
                onChange={() => setStatus(s.value)}
              />
              <span>{s.label}</span>
            </label>
          ))}
        </fieldset>

        {status === 'for_sale' && (
          <label className="upload__field">
            <span className="label">Price ({siteConfig.currency})</span>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              max={1_000_000}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              aria-invalid={!!errors.price}
              aria-describedby={described('price')}
            />
            {err('price')}
          </label>
        )}

        <fieldset className="upload__group">
          <legend className="label">Watermark on the public preview</legend>
          {WATERMARKS.map((w) => (
            <label key={w.value} className="upload__check">
              <input
                type="radio"
                name="watermark"
                value={w.value}
                checked={watermark === w.value}
                onChange={() => setWatermark(w.value)}
              />
              <span>{w.label}</span>
            </label>
          ))}
        </fieldset>
      </fieldset>

      <div role="status" className="upload__status">
        {stage === 'uploading' && (
          <>
            <span className="label">Uploading…</span>
            <progress aria-label="Uploading" />
          </>
        )}
        {stage === 'processing' && (
          <>
            <span className="label">Preparing previews…</span>
            <progress aria-label="Preparing previews" />
          </>
        )}
      </div>
      {formError && (
        <p role="alert" className="upload__error">
          {formError}
        </p>
      )}

      <button type="submit" className="btn btn--solid upload__submit" disabled={busy}>
        {busy ? 'Publishing…' : 'Publish artwork'}
      </button>
    </form>
  )
}
