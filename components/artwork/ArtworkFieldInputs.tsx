import { siteConfig } from '@/lib/config'
import { MEDIUMS, STYLES } from '@/lib/taxonomy'
import type { ArtworkStatus, Style } from '@/lib/supabase/types'

export type ArtworkFieldValues = {
  title: string
  description: string
  medium: string
  styles: Style[]
  status: ArtworkStatus
  price: string
}

export const EMPTY_ARTWORK_FIELDS: ArtworkFieldValues = {
  title: '',
  description: '',
  medium: '',
  styles: [],
  status: 'for_sale',
  price: '',
}

const STATUSES: { value: ArtworkStatus; label: string }[] = [
  { value: 'for_sale', label: 'For sale' },
  { value: 'price_on_request', label: 'Price on request' },
  { value: 'not_for_sale', label: 'Not for sale' },
]

/** Title, description, medium, styles, status and price — shared by upload and edit. */
export function ArtworkFieldInputs({
  values,
  errors,
  onChange,
}: {
  values: ArtworkFieldValues
  errors: Record<string, string>
  onChange: (patch: Partial<ArtworkFieldValues>) => void
}) {
  const toggleStyle = (s: Style) =>
    onChange({ styles: values.styles.includes(s) ? values.styles.filter((x) => x !== s) : [...values.styles, s] })
  const err = (k: string) =>
    errors[k] ? (
      <span id={`err-${k}`} className="upload__error">
        {errors[k]}
      </span>
    ) : null
  const described = (k: string) => (errors[k] ? `err-${k}` : undefined)

  return (
    <>
      <label className="upload__field">
        <span className="label">Title</span>
        <input
          value={values.title}
          onChange={(e) => onChange({ title: e.target.value })}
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
          value={values.description}
          onChange={(e) => onChange({ description: e.target.value })}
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
          value={values.medium}
          onChange={(e) => onChange({ medium: e.target.value })}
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
          Styles — up to {siteConfig.maxStyles} ({values.styles.length} chosen)
        </legend>
        <div className="upload__chips">
          {STYLES.map((s) => {
            const checked = values.styles.includes(s.value)
            return (
              <label key={s.value} className="upload__check">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && values.styles.length >= siteConfig.maxStyles}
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
              checked={values.status === s.value}
              onChange={() => onChange({ status: s.value })}
            />
            <span>{s.label}</span>
          </label>
        ))}
      </fieldset>

      {values.status === 'for_sale' && (
        <label className="upload__field">
          <span className="label">Price ({siteConfig.currency})</span>
          <input
            type="number"
            inputMode="decimal"
            min={1}
            max={1_000_000}
            step="0.01"
            value={values.price}
            onChange={(e) => onChange({ price: e.target.value })}
            required
            aria-invalid={!!errors.price}
            aria-describedby={described('price')}
          />
          {err('price')}
        </label>
      )}
    </>
  )
}
