'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ZodType } from 'zod'
import { fieldErrors } from '@/lib/forms/fieldErrors'

type Values = Record<string, FormDataEntryValue>

/**
 * Inline form validation that replaces the browser's validation bubbles.
 *
 * - On submit: every field is checked; if any fail, submission is stopped and
 *   focus moves to the first invalid field.
 * - Before the first submit attempt, a field is checked when you leave it, but
 *   only if you typed something (an untouched empty field isn't an error yet).
 * - After a field shows an error, it is re-checked as you type, so the message
 *   disappears the moment it's fixed.
 * - Nothing moves under a press: a field-leave check caused by pressing a
 *   button waits until the pointer is released. Otherwise a message appearing
 *   above the button would push it away and the click would land elsewhere.
 */
export function useInlineValidation(schema: ZodType, normalize: (v: Values) => Values = (v) => v) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const attempted = useRef(false)
  const uid = useId()
  const pressing = useRef(false)
  const deferred = useRef<(() => void) | null>(null)

  useEffect(() => {
    const down = () => {
      pressing.current = true
    }
    const up = () => {
      pressing.current = false
      const run = deferred.current
      deferred.current = null
      // After this task, so the click (and any submit it triggers) goes first.
      if (run) setTimeout(run, 0)
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up, true)
    document.addEventListener('pointercancel', up, true)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up, true)
      document.removeEventListener('pointercancel', up, true)
    }
  }, [])

  const check = useCallback(
    (form: HTMLFormElement) => fieldErrors(schema, normalize(Object.fromEntries(new FormData(form)))),
    [schema, normalize],
  )

  /** Re-check the named fields, keeping other fields' messages as they are. */
  const recheck = (form: HTMLFormElement, names: string[]) => {
    const next = check(form)
    setErrors((prev) => {
      const merged = { ...prev }
      for (const n of names) {
        if (next[n]) merged[n] = next[n]
        else delete merged[n]
      }
      return merged
    })
  }

  const fieldOf = (target: EventTarget) =>
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target : null

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    attempted.current = true
    const next = check(e.currentTarget)
    setErrors(next)
    const names = Object.keys(next)
    if (names.length === 0) return
    e.preventDefault()
    const first = Array.from(e.currentTarget.elements).find(
      (el): el is HTMLInputElement => el instanceof HTMLInputElement && names.includes(el.name),
    )
    first?.focus()
  }

  const onBlur = (e: React.FocusEvent<HTMLFormElement>) => {
    const field = fieldOf(e.target)
    if (!field?.name) return
    if (!attempted.current && !errors[field.name] && field.value === '') return
    const form = e.currentTarget
    const run = () => recheck(form, [field.name])
    if (pressing.current) deferred.current = run
    else run()
  }

  const onChange = (e: React.FormEvent<HTMLFormElement>) => {
    const name = fieldOf(e.target)?.name
    if (!name || !(attempted.current || errors[name])) return
    // A password change can fix or break its confirmation, so re-check both.
    recheck(e.currentTarget, name === 'password' && 'confirm' in errors ? [name, 'confirm'] : [name])
  }

  const errorId = (name: string) => `${uid}-${name}-error`

  return {
    errors,
    errorId,
    formProps: { noValidate: true, onSubmit, onBlur, onChange },
    fieldProps: (name: string) => ({
      'aria-invalid': errors[name] ? (true as const) : undefined,
      'aria-describedby': errors[name] ? errorId(name) : undefined,
    }),
  }
}
