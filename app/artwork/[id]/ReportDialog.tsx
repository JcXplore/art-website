'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { submitReport } from '@/lib/reports/actions'
import { REPORT_REASONS } from '@/lib/reports/schema'
import type { ReportReason } from '@/lib/supabase/types'
import css from './report.module.css'

export function ReportDialog({ artworkId }: { artworkId: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const uid = useId()
  const [reason, setReason] = useState<ReportReason>('copyright')
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle')
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    // Native <dialog> restores focus on close in modern browsers; do it explicitly as well.
    const onClose = () => triggerRef.current?.focus()
    d.addEventListener('close', onClose)
    return () => d.removeEventListener('close', onClose)
  }, [])

  function open() {
    setStatus('idle')
    setNote('')
    setReason('copyright')
    ref.current?.showModal()
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    startTransition(async () => {
      try {
        const res = await submitReport({ artworkId, reason, note })
        setStatus(res.ok ? 'sent' : 'error')
      } catch {
        setStatus('error')
      }
    })
  }

  return (
    <>
      <button ref={triggerRef} type="button" className={css.trigger} onClick={open}>
        Report
      </button>
      <dialog
        ref={ref}
        className={css.dialog}
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close()
        }}
      >
        <h2 id={`${uid}-title`} className={`display ${css.title}`}>
          Report this work
        </h2>
        {status === 'sent' ? (
          <div className={css.body}>
            <p role="status">Thanks — we&apos;ll take a look.</p>
            <button type="button" className="btn btn--outline" onClick={() => ref.current?.close()}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className={css.body}>
            <fieldset className={css.fieldset}>
              <legend className="label">Reason</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r.value} className={css.radio}>
                  <input
                    type="radio"
                    name={`${uid}-reason`}
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </fieldset>
            <div className={css.field}>
              <label htmlFor={`${uid}-note`} className="label">
                Note (optional)
              </label>
              <textarea
                id={`${uid}-note`}
                className={css.textarea}
                rows={4}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {status === 'error' && (
              <p role="alert" className={css.error}>
                Something went wrong. Please try again.
              </p>
            )}
            <div className={css.buttons}>
              <button type="submit" className="btn btn--solid" disabled={pending}>
                {pending ? 'Sending…' : 'Send report'}
              </button>
              <button type="button" className="btn btn--outline" onClick={() => ref.current?.close()}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}
