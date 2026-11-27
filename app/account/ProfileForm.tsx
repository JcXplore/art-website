'use client'

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Avatar } from '@/components/artist/Avatar'
import { updateProfile } from '@/lib/account/actions'
import {
  AVATAR_MAX_BYTES,
  BIO_MAX,
  DISPLAY_NAME_MAX,
  LINK_LABEL_MAX,
  MAX_LINKS,
  profileErrorsOf,
  profileSchema,
  type ProfileLink,
} from '@/lib/account/schema'
import { formatMB } from '@/lib/format'
import { siteConfig } from '@/lib/config'
import css from './account.module.css'

type Initial = { displayName: string; bio: string; links: ProfileLink[]; avatarUrl: string | null }

const messages: Record<string, string> = {
  auth: 'Your session has ended. Please sign in again and retry.',
  avatar_type: 'Your avatar must be a JPG or PNG image.',
  avatar_too_large: `Your avatar must be ${formatMB(AVATAR_MAX_BYTES)} or smaller.`,
  avatar_dimensions: `This image is too large to process — please use one under ${siteConfig.maxInputPixels / 1_000_000} megapixels.`,
  invalid: 'Some details need fixing — see the highlighted fields.',
  unknown: 'Something went wrong on our side. Please try again.',
}

const padLinks = (links: ProfileLink[]) =>
  Array.from({ length: MAX_LINKS }, (_, i) => links[i] ?? { label: '', url: '' })

export function ProfileForm({ initial }: { initial: Initial }) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [displayName, setDisplayName] = useState(initial.displayName)
  const [bio, setBio] = useState(initial.bio)
  const [rows, setRows] = useState(() => padLinks(initial.links))
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => () => void (avatarPreview && URL.revokeObjectURL(avatarPreview)), [avatarPreview])

  // Blank link rows are dropped before validation, so map error indexes back to rows.
  const kept = rows.flatMap((r, i) => (r.label.trim() || r.url.trim() ? [i] : []))
  const toRowErrors = (e: Record<string, string>) => {
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(e)) {
      const m = /^links\.(\d+)\.(label|url)$/.exec(k)
      out[m ? `links.${kept[Number(m[1])]}.${m[2]}` : k] = v
    }
    return out
  }

  function chooseAvatar() {
    const f = fileRef.current?.files?.[0]
    setSaved(false)
    setErrors((e) => ({ ...e, avatar: '' }))
    if (!f) return setAvatarPreview(null)
    if (f.type !== 'image/jpeg' && f.type !== 'image/png') {
      setErrors((e) => ({ ...e, avatar: messages.avatar_type }))
    } else if (f.size > AVATAR_MAX_BYTES) {
      setErrors((e) => ({ ...e, avatar: messages.avatar_too_large }))
    }
    setAvatarPreview(URL.createObjectURL(f))
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    setSaved(false)
    setFormError(null)
    const parsed = profileSchema.safeParse({ displayName, bio, links: kept.map((i) => rows[i]) })
    const clientErrors = parsed.success ? {} : toRowErrors(profileErrorsOf(parsed.error))
    if (errors.avatar) clientErrors.avatar = errors.avatar
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) {
      setFormError(messages.invalid)
      return
    }

    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      try {
        const res = await updateProfile(fd)
        if (res.ok) {
          setSaved(true)
          setAvatarPreview(null)
          if (fileRef.current) fileRef.current.value = ''
          router.refresh()
          return
        }
        if (res.error === 'invalid') setErrors(toRowErrors(res.fieldErrors))
        if (res.error === 'avatar_type' || res.error === 'avatar_too_large' || res.error === 'avatar_dimensions') {
          setErrors({ avatar: messages[res.error] })
        }
        setFormError(messages[res.error])
      } catch {
        setFormError(messages.unknown)
      }
    })
  }

  const err = (k: string) =>
    errors[k] ? (
      <span id={`err-${k.replace(/\./g, '-')}`} className="upload__error">
        {errors[k]}
      </span>
    ) : null
  const described = (k: string) => (errors[k] ? `err-${k.replace(/\./g, '-')}` : undefined)
  const setRow = (i: number, patch: Partial<ProfileLink>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <form className="upload__form" onSubmit={onSubmit} noValidate>
      <fieldset className="upload__fields" disabled={pending}>
        <div className="upload__field">
          <label htmlFor="avatar" className="label">
            Avatar — JPG or PNG, up to {formatMB(AVATAR_MAX_BYTES)}
          </label>
          <div className={css.avatarRow}>
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img src={avatarPreview} alt="" width={96} height={96} style={{ borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <Avatar url={initial.avatarUrl} name={displayName || initial.displayName} size={96} />
            )}
            <input
              ref={fileRef}
              id="avatar"
              name="avatar"
              type="file"
              accept="image/jpeg,image/png"
              onChange={chooseAvatar}
              aria-invalid={!!errors.avatar}
              aria-describedby={described('avatar')}
            />
          </div>
          {err('avatar')}
        </div>

        <label className="upload__field">
          <span className="label">Display name</span>
          <input
            name="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={DISPLAY_NAME_MAX}
            required
            autoComplete="name"
            aria-invalid={!!errors.displayName}
            aria-describedby={described('displayName')}
          />
          {err('displayName')}
        </label>

        <label className="upload__field">
          <span className="label">Bio</span>
          <textarea
            name="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={BIO_MAX}
            rows={5}
            aria-invalid={!!errors.bio}
            aria-describedby={described('bio') ?? 'bio-count'}
          />
          <span id="bio-count" className={css.counter}>
            {bio.length} / {BIO_MAX}
          </span>
          {err('bio')}
        </label>

        <fieldset className={`upload__fields ${css.linkGroup}`}>
          <legend className="label">Links — up to {MAX_LINKS}, starting with https://</legend>
          {rows.map((r, i) => (
            <div key={i} className={css.linkRow}>
              <label className="upload__field">
                <span className="label">Link {i + 1} label</span>
                <input
                  name="linkLabel"
                  value={r.label}
                  onChange={(e) => setRow(i, { label: e.target.value })}
                  maxLength={LINK_LABEL_MAX}
                  aria-invalid={!!errors[`links.${i}.label`]}
                  aria-describedby={described(`links.${i}.label`)}
                />
                {err(`links.${i}.label`)}
              </label>
              <label className="upload__field">
                <span className="label">Link {i + 1} URL</span>
                <input
                  name="linkUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  value={r.url}
                  onChange={(e) => setRow(i, { url: e.target.value })}
                  aria-invalid={!!errors[`links.${i}.url`]}
                  aria-describedby={described(`links.${i}.url`)}
                />
                {err(`links.${i}.url`)}
              </label>
            </div>
          ))}
          {err('links')}
        </fieldset>
      </fieldset>

      <div role="status" className="upload__status">
        {saved && <p className={css.saved}>Profile saved.</p>}
      </div>
      {formError && (
        <p role="alert" className="upload__error">
          {formError}
        </p>
      )}
      <button type="submit" className="btn btn--solid upload__submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  )
}
