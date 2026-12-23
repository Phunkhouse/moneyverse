'use client'

import { useEffect, useRef } from 'react'

/** Fields that open the on-screen keyboard. */
const TYPED =
  'textarea, input:not([type="radio"], [type="checkbox"], [type="file"])'

/**
 * Keeps the dialog it is in above a phone's keyboard (MON-75). iOS and Android lay the keyboard
 * over the page without making it smaller, and the page behind a modal does not scroll, so a field
 * low in the sheet would be typed in unseen. The covered height goes to Sheet.module.scss as
 * `--keyboard`, and the field being typed in is scrolled into what is left.
 */
export function KeyboardRoom() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const dialog = ref.current?.closest('dialog')
    const view = window.visualViewport
    if (!dialog || !view) return
    let covered = 0
    let settled: ReturnType<typeof setTimeout> | undefined

    const reveal = () => {
      const field = document.activeElement
      if (covered > 0 && field?.matches(TYPED) && dialog.contains(field))
        field.scrollIntoView({ block: 'nearest' })
    }
    const fit = () => {
      // Zooming in makes the visible part smaller too, but covers nothing.
      const next =
        view.scale > 1.01
          ? 0
          : Math.max(
              0,
              Math.round(window.innerHeight - view.height - view.offsetTop),
            )
      if (next === covered) return
      covered = next
      dialog.style.setProperty('--keyboard', `${covered}px`)
      reveal()
    }

    const focused = () => {
      reveal()
      // Once the keyboard has slid in: Safari's toolbar changes the page's height on the way.
      clearTimeout(settled)
      settled = setTimeout(fit, 700)
    }

    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    window.addEventListener('resize', fit)
    dialog.addEventListener('focusin', focused)
    return () => {
      clearTimeout(settled)
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
      dialog.removeEventListener('focusin', focused)
      dialog.style.removeProperty('--keyboard')
    }
  }, [])

  return <span ref={ref} hidden />
}
