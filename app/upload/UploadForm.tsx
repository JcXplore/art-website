'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { siteConfig } from '@/lib/config'
import { createBrowserSupabase } from '@/lib/supabase/client'
import { createUploadTarget, finalizeArtwork } from '@/lib/upload/actions'
import { quotaCheck } from '@/lib/upload/quota'
import { artworkFieldsSchema, fieldErrorsOf, validateFileMeta } from '@/lib/upload/validate'
import type { WatermarkMode } from '@/lib/supabase/types'
import {
  ArtworkFieldInputs,
  EMPTY_ARTWORK_FIELDS,
  type ArtworkFieldValues,
} from '@/components/artwork/ArtworkFieldInputs'
import { FileDrop } from './FileDrop'
import { StorageMeter } from '@/components/account/StorageMeter'
import { fileMessages, serverMessages } from './messages'

type Stage = 'idle' | 'uploading' | 'processing' | 'done'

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
    const pixels = bitmap.width * bitmap.height
    bitmap.close()
    if (pixels > siteConfig.maxInputPixels) return fileMessages.too_many_pixels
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
  const [values, setValues] = useState<ArtworkFieldValues>(EMPTY_ARTWORK_FIELDS)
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

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const fields = { ...values, watermark }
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
        // Here too_large means too many pixels (the file size was checked in step 1).
        throw new Error(result.error === 'too_large' ? 'too_many_pixels' : result.error)
      }
      setStage('done')
      router.push(`/artwork/${result.id}`)
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unknown'
      setFormError(serverMessages[code] ?? serverMessages.unknown)
      setStage('idle')
    }
  }

  return (
    <form className="upload__form" onSubmit={onSubmit} noValidate>
      <StorageMeter usedBytes={usedBytes} />

      <FileDrop
        previewUrl={previewUrl}
        fileName={file?.name ?? null}
        error={fileError}
        disabled={busy}
        onFile={chooseFile}
      />

      <fieldset className="upload__fields" disabled={busy}>
        <ArtworkFieldInputs values={values} errors={errors} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} />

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
