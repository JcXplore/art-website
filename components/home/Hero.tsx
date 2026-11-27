import Image from 'next/image'
import Link from 'next/link'
import css from './Hero.module.css'

export function Hero() {
  return (
    <section className={css.hero} aria-labelledby="hero-title">
      <div className={css.stage}>
        <div className={css.media} aria-hidden="true">
          <div className={css.mediaInner} data-parallax="">
            <Image
              src="/images/creation-of-adam-hands.jpg"
              alt=""
              fill
              priority
              sizes="100vw"
              className={css.image}
            />
          </div>
          <div className={css.vignette} />
        </div>
        <div className={css.words}>
          <h1 id="hero-title" className={`display ${css.title}`} data-settle="">
            <span className={css.line}>Where art</span> <span className={css.line}>begins</span>
          </h1>
          <p className={css.touch}>the space between two hands</p>
        </div>
      </div>
      <div className={css.foot}>
        <p className={css.intro}>
          A gallery for artists, collectors and anyone looking to be moved. Upload your work. Find your next
          inspiration.
        </p>
        <div className={css.actions}>
          <Link href="/gallery" className="btn btn--solid">
            Explore the gallery
          </Link>
          <Link href="/upload" className="btn btn--outline">
            Upload your art
          </Link>
        </div>
      </div>
      <p className={`label ${css.caption}`}>Michelangelo, The Creation of Adam, c. 1512</p>
    </section>
  )
}
