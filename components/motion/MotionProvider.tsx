'use client'

import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/**
 * Smooth scrolling and scroll-linked motion for the content it wraps. Opt in
 * with data attributes:
 *   data-reveal   fade up 24px over 1.1s once in view (see <Reveal>)
 *   data-parallax drift down (yPercent 8) while its section scrolls away
 *   data-settle   letter-spacing settles in on load
 *   data-drift    slides 40px sideways as it scrolls through the viewport
 * Nothing runs under prefers-reduced-motion. Initial states are set here, in
 * JS, so content stays visible if scripts never run.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    gsap.registerPlugin(ScrollTrigger)
    const lenis = new Lenis({ autoRaf: false })
    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    const ctx = gsap.context(() => {
      for (const el of gsap.utils.toArray<HTMLElement>('[data-reveal]')) {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 1.1,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
      }
      for (const el of gsap.utils.toArray<HTMLElement>('[data-parallax]')) {
        gsap.to(el, {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: { trigger: el.parentElement ?? el, start: 'top top', end: 'bottom top', scrub: true },
        })
      }
      for (const el of gsap.utils.toArray<HTMLElement>('[data-settle]')) {
        gsap.from(el, { letterSpacing: '0.08em', duration: 2.2, ease: 'power3.out' })
      }
      for (const el of gsap.utils.toArray<HTMLElement>('[data-drift]')) {
        gsap.fromTo(
          el,
          { x: 40 },
          { x: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
        )
      }
    }, root.current ?? undefined)

    return () => {
      ctx.revert()
      gsap.ticker.remove(raf)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
    }
  }, [])

  return <div ref={root}>{children}</div>
}
