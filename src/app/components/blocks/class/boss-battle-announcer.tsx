'use client'

import { useEffect } from 'react'

// Lives outside the cards a battle swaps, so the news of a reveal, a new question or the end is read
// out, and the focus of a button that left with its card goes to the page's `h1` instead of the body
export const BossBattleAnnouncer = ({
  announcement
}: {
  announcement: string
}) => {
  useEffect(() => {
    if (document.activeElement && document.activeElement !== document.body) {
      return
    }
    const heading = document.querySelector<HTMLElement>('main h1')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus()
  }, [announcement])

  return (
    <p aria-live="polite" className="sr-only">
      {announcement}
    </p>
  )
}
