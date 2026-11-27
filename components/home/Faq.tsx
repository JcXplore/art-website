'use client'

import { useId, useRef, useState } from 'react'
import { siteConfig } from '@/lib/config'
import css from './Faq.module.css'

type QA = { q: string; a: string }

const mb = (bytes: number) => Math.round(bytes / 1024 / 1024)

// Draft copy — the owner will edit.
const GROUPS: { label: string; items: QA[] }[] = [
  {
    label: 'Visitors',
    items: [
      {
        q: 'Is it free to join?',
        a: 'Yes. Browsing is open to everyone, and an account — free — lets you like works and keep a board of favourites.',
      },
      {
        q: 'When can I buy art?',
        a: 'Checkout is coming soon. Add pieces to your cart and leave your email at checkout; we will write the moment buying opens.',
      },
      {
        q: 'Do I need an account to browse?',
        a: 'No. The gallery, artist pages and your cart all work without signing in. Your cart follows you once you do.',
      },
      {
        q: 'How do likes decide what is featured?',
        a: `The home page shows the works and artists with the most likes in the last ${siteConfig.featuredWindowDays} days, topped up with the newest arrivals.`,
      },
    ],
  },
  {
    label: 'Artists',
    items: [
      {
        q: 'Who owns the art I upload?',
        a: 'You do. Uploading gives us permission to show your work here, nothing more. You can edit or delete any piece at any time.',
      },
      {
        q: 'How do I protect my images?',
        a: `Your original file stays private and is never shown or linked. Visitors only see a preview of at most ${siteConfig.previewLongSide} px, and you can add a faint name watermark to it.`,
      },
      {
        q: 'What can I upload?',
        a: `JPG or PNG files up to ${mb(siteConfig.uploadMaxBytes)} MB, at least ${siteConfig.uploadMinLongSide} px on the long side. Uploads go live straight away.`,
      },
      {
        q: 'How much space do I get?',
        a: `Every artist has ${mb(siteConfig.artistStorageLimitBytes)} MB. Your account page shows what you have used; deleting a work frees its space.`,
      },
    ],
  },
]

export function Faq() {
  const id = useId()
  const [tab, setTab] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  function select(i: number, focus = false) {
    setTab(i)
    setOpen(null)
    if (focus) tabs.current[i]?.focus()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = GROUPS.length - 1
    const next =
      e.key === 'ArrowRight' ? (tab === last ? 0 : tab + 1)
      : e.key === 'ArrowLeft' ? (tab === 0 ? last : tab - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next === null) return
    e.preventDefault()
    select(next, true)
  }

  const group = GROUPS[tab]
  return (
    <section className={css.faq} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={`display ${css.title}`}>
        Questions
      </h2>
      <div className={css.tabs} role="tablist" aria-label="Questions for" onKeyDown={onKeyDown}>
        {GROUPS.map((g, i) => (
          <button
            key={g.label}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === tab}
            aria-controls={`${id}-panel`}
            tabIndex={i === tab ? 0 : -1}
            className={`label ${css.tab}`}
            onClick={() => select(i)}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} className={css.panel}>
        {group.items.map((item, i) => {
          const key = `${tab}-${i}`
          const expanded = open === key
          return (
            <div key={key} className={css.item}>
              <h3 className={css.question}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`${id}-a-${key}`}
                  className={css.toggle}
                  onClick={() => setOpen(expanded ? null : key)}
                >
                  <span>{item.q}</span>
                  <span className={css.sign} aria-hidden="true">
                    {expanded ? '−' : '+'}
                  </span>
                </button>
              </h3>
              <div id={`${id}-a-${key}`} className={css.answer} hidden={!expanded}>
                <p>{item.a}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
