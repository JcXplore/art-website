'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArtworkFieldInputs, type ArtworkFieldValues } from '@/components/artwork/ArtworkFieldInputs'
import { updateArtwork } from '@/lib/account/actions'
import type { WatermarkMode } from '@/lib/supabase/types'
import { artworkFieldsSchema, fieldErrorsOf } from '@/lib/upload/validate'
import css from '../../../account.module.css'

const messages: Record<string, string> = {
  auth: 'You can only edit your own work. Please sign in again and retry.',
  not_found: 'This artwork no longer exists.',
  invalid_fields: 'Some details need fixing — see the highlighted fields.',
  unknown: 'Something went wrong on our side. Please try again.',
}

export function EditArtworkForm({
  artworkId,
  watermark,
  initial,
}: {
  artworkId: string
  watermark: WatermarkMode
  initial: ArtworkFieldValues
}) {
  const router = useRouter()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    setFormError(null)
    // The watermark is fixed at upload; it's sent only so the shared schema validates.
    const parsed = artworkFieldsSchema.safeParse({ ...values, watermark })
    setErrors(parsed.success ? {} : fieldErrorsOf(parsed.error))
    if (!parsed.success) return setFormError(messages.invalid_fields)

    startTransition(async () => {
      try {
        const res = await updateArtwork(artworkId, values)
        if (res.ok) {
          router.push('/account/artworks')
          router.refresh()
          return
        }
        if (res.error === 'invalid_fields') setErrors(res.fieldErrors)
        setFormError(messages[res.error])
      } catch {
        setFormError(messages.unknown)
      }
    })
  }

  return (
    <form className="upload__form" onSubmit={onSubmit} noValidate>
      <p className={css.note}>
        The image can’t be replaced, and the watermark ({watermark === 'corner' ? 'faint name in corner' : 'none'}) is
        fixed at upload. To change either, delete this piece and upload it again.
      </p>
      <fieldset className="upload__fields" disabled={pending}>
        <ArtworkFieldInputs values={values} errors={errors} onChange={(p) => setValues((v) => ({ ...v, ...p }))} />
      </fieldset>
      {formError && (
        <p role="alert" className="upload__error">
          {formError}
        </p>
      )}
      <button type="submit" className="btn btn--solid upload__submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  )
}
