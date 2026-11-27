import { Reveal } from '@/components/motion/Reveal'
import css from './About.module.css'

// Draft copy — the owner will edit.
export function About() {
  return (
    <section className={css.about} aria-labelledby="about-title">
      <Reveal>
        <h2 id="about-title" className={`display ${css.title}`}>
          <span className={css.we}>We</span> <span className={css.are}>are</span>
        </h2>
      </Reveal>
      <Reveal className={css.body}>
        <p className={css.lead}>a small gallery without walls, for original work made by hand, by lens and by screen.</p>
        <p>
          Artists show their work here for free and keep every right to it. Collectors and the simply curious come to
          wander, to like what moves them and to find the people behind it. No algorithms shouting, no noise — just
          the work, given room to breathe.
        </p>
      </Reveal>
    </section>
  )
}
