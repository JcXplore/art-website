/**
 * An inline validation message under a field, or a form-level one with
 * `role="alert"`. Fields reference it through `aria-describedby`, so screen
 * readers read it with the field it belongs to.
 */
export function FieldError({ id, children, alert = false }: { id?: string; children?: React.ReactNode; alert?: boolean }) {
  if (!children) return null
  return (
    <p id={id} className="field-error" role={alert ? 'alert' : undefined}>
      <ErrorIcon />
      <span>{children}</span>
    </p>
  )
}

/** The small drawn mark that leads every validation message. */
export function ErrorIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <path d="M8 4.5v4.25" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="8" cy="11.25" r="0.85" fill="currentColor" />
    </svg>
  )
}
