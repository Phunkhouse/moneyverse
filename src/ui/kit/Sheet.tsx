'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { Dialog } from '@subfloor/react'
import { useWords } from '#words'
import { BackIcon } from './icons.tsx'
import styles from './Sheet.module.scss'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  /** A way back at the start of the header, in place of ×: for a sheet over another one. */
  back?: { label: string; onClick: () => void }
  /** Quiet words at the end of the header. */
  aside?: ReactNode
  /** A round icon button before ×, which switches something in the sheet on and off. */
  toggle?: {
    label: string
    icon: ReactNode
    pressed: boolean
    onClick: () => void
  }
  /** As tall as a sheet can be, whatever is in it. */
  full?: boolean
  /** What takes the focus once it has closed, when not the opener. */
  returnFocus?: () => HTMLElement | null
  children: ReactNode
}

// The same width as `$wide` in ../styles/_breakpoints.scss: a bottom sheet below it, a centred
// dialog from it (docs/design).
const WIDE = '(min-width: 760px)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const isWide = () => window.matchMedia(WIDE).matches
// A closed sheet renders the same either way, so the server can say "narrow".
const isWideOnServer = () => false

/** Whether sheets are centred dialogs now, on a computer, and not at the bottom of a phone. */
export const useWide = () =>
  useSyncExternalStore(subscribe, isWide, isWideOnServer)

/**
 * A modal sheet on Subfloor's dialog (ADR 0007): focus moves in and back, Escape, the backdrop
 * and a swipe down on a phone close it, and the page behind is inert and does not scroll. Its
 * contents render only while it is open, so it starts fresh each time. Mark the field that should
 * take focus with `data-autofocus` (React's autoFocus runs before the dialog opens).
 */
export function Sheet({
  open,
  onClose,
  title,
  back,
  aside,
  toggle,
  full,
  returnFocus,
  children,
}: Props) {
  const { t } = useWords()

  const wide = useWide()
  return (
    <Dialog
      className={[styles.sheet, back && styles.over, full && styles.full]
        .filter(Boolean)
        .join(' ')}
      title={
        aside ? (
          <span className={styles.title}>
            {title} <span className={styles.aside}>{aside}</span>
          </span>
        ) : (
          title
        )
      }
      closeButton={!back}
      headerActions={
        back ? (
          <button
            type="button"
            className="sf-dialog__action"
            aria-label={back.label}
            onClick={back.onClick}
          >
            <BackIcon />
          </button>
        ) : (
          toggle && (
            <button
              type="button"
              className={`sf-dialog__action ${styles.toggle}`}
              aria-label={toggle.label}
              aria-pressed={toggle.pressed}
              onClick={toggle.onClick}
            >
              {toggle.icon}
            </button>
          )
        )
      }
      returnFocus={returnFocus}
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      placement={wide ? 'center' : 'bottom'}
      closeLabel={t.common.close}
      keepMounted={false}
    >
      {children}
    </Dialog>
  )
}
