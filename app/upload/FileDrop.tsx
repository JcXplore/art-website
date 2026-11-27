'use client'

import { useState, type DragEvent } from 'react'
import { siteConfig } from '@/lib/config'
import { ACCEPTED_TYPES } from '@/lib/upload/validate'
import { formatMB } from './messages'
import { ErrorIcon } from '@/components/forms/FieldError'

/** Drag-and-drop zone plus file picker, with a live preview of the chosen image. */
export function FileDrop({
  previewUrl,
  fileName,
  error,
  disabled,
  onFile,
}: {
  previewUrl: string | null
  fileName: string | null
  error: string | null
  disabled: boolean
  onFile: (file: File) => void
}) {
  const [over, setOver] = useState(false)

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file && !disabled) onFile(file)
  }

  return (
    <div className="upload__file">
      <div
        className={`upload__drop${over ? ' upload__drop--over' : ''}${error ? ' upload__drop--error' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        {previewUrl ? (
          // Local object URL preview; next/image can't optimise blob: URLs.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="upload__preview" src={previewUrl} alt="Preview of the chosen image" />
        ) : (
          <p className="upload__hint">Drag an image here</p>
        )}
        <label className="btn btn--outline upload__pick">
          {fileName ? 'Choose a different file' : 'Choose a file'}
          <input
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            className="visually-hidden"
            disabled={disabled}
            aria-describedby="upload-file-help upload-file-error"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onFile(file)
              e.target.value = ''
            }}
          />
        </label>
        {fileName && <p className="upload__filename">{fileName}</p>}
      </div>
      <p id="upload-file-help" className="upload__help">
        JPG or PNG, up to {formatMB(siteConfig.uploadMaxBytes)}, at least {siteConfig.uploadMinLongSide} px on the
        longest side.
      </p>
      {/* Always mounted so the live region announces new messages; empty hides it. */}
      <p id="upload-file-error" role="alert" className="field-error upload__file-error">
        {error && (
          <>
            <ErrorIcon />
            <span>{error}</span>
          </>
        )}
      </p>
    </div>
  )
}
