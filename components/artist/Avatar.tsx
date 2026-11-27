import Image from 'next/image'
import css from './Avatar.module.css'

/** Round avatar; falls back to the name's first letter. Decorative next to a visible name. */
export function Avatar({ url, name, size }: { url: string | null; name: string; size: number }) {
  return (
    <span className={css.avatar} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {url ? <Image src={url} alt="" width={size} height={size} sizes={`${size}px`} /> : (name.trim()[0] ?? '?')}
    </span>
  )
}
