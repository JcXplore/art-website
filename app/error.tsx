'use client'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="prose">
      <h1 className="display">Something went wrong</h1>
      <p>Please try again. If it keeps happening, let us know.</p>
      <button type="button" className="btn btn--solid" onClick={reset}>
        Try again
      </button>
    </main>
  )
}
