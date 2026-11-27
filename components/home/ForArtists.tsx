import Link from 'next/link'
import { Reveal } from '@/components/motion/Reveal'
import css from './ForArtists.module.css'

// Draft copy — the owner will edit.
const STEPS = [
  { title: 'Create an account', text: 'Choose a name and a handle. It takes a minute and costs nothing.' },
  { title: 'Upload your work', text: 'Add a JPG or PNG, a title and a few words. It goes live straight away.' },
  { title: 'Share it with the world', text: 'Every piece has its own page to share, and likes help it get featured here.' },
]

export function ForArtists() {
  return (
    <section className={css.forArtists} aria-labelledby="for-artists-title">
      <Reveal>
        <h2 id="for-artists-title" className={`display ${css.title}`}>
          For artists
        </h2>
      </Reveal>
      <ol className={css.steps}>
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Reveal className={css.step}>
              <span className={css.number} aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className={css.stepTitle}>{s.title}</h3>
              <p>{s.text}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal className={css.cta}>
        <Link href="/upload" className="btn btn--solid">
          Upload your art
        </Link>
      </Reveal>
    </section>
  )
}
