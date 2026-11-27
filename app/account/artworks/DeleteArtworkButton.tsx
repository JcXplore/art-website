'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteArtwork } from '@/lib/account/actions'
import css from '../account.module.css'

/** Delete with a native modal <dialog> to confirm. */
export function DeleteArtworkButton({ artworkId, title }: { artworkId: string; title: string }) {
  const router = useRouter()
  const ref = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const uid = useId()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onClose = () => triggerRef.current?.focus()
    d.addEventListener('close', onClose)
    return () => d.removeEventListener('close', onClose)
  }, [])

  function open() {
    setError(null)
    ref.current?.showModal()
  }

  function confirm() {
    if (pending) return
    startTransition(async () => {
      try {
        const res = await deleteArtwork(artworkId)
        if (res.ok || res.error === 'not_found') {
          ref.current?.close()
          router.refresh()
          return
        }
        setError('You can only delete your own work. Please sign in again and retry.')
      } catch {
        setError('Something went wrong on our side. Please try again.')
      }
    })
  }

  return (
    <>
      <button ref={triggerRef} type="button" className="btn btn--outline" onClick={open} aria-label={`Delete ${title}`}>
        Delete
      </button>
      <dialog
        ref={ref}
        className={css.dialog}
        aria-modal="true"
        aria-labelledby={`${uid}-q`}
        onClick={(e) => {
          if (e.target === ref.current && !pending) ref.current?.close()
        }}
        onCancel={(e) => pending && e.preventDefault()}
      >
        <p id={`${uid}-q`}>Delete this artwork? This can&apos;t be undone.</p>
        {error && (
          <p role="alert" className={css.error}>
            {error}
          </p>
        )}
        <div className={css.dialogButtons}>
          <button type="button" className={`btn ${css.danger}`} onClick={confirm} disabled={pending}>
            {pending ? 'Deleting…' : 'Delete'}
          </button>
          <button type="button" className="btn btn--outline" onClick={() => ref.current?.close()} disabled={pending}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  )
}
