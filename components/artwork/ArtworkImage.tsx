'use client'

import Image from 'next/image'
import styles from './ArtworkImage.module.css'

type Props = {
  src: string
  alt: string
  width: number
  height: number
  sizes: string
  priority?: boolean
}

/** next/image with casual-copy deterrents: no drag, no context menu, no selection. */
export function ArtworkImage({ src, alt, width, height, sizes, priority }: Props) {
  return (
    <Image
      className={styles.image}
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
    />
  )
}
