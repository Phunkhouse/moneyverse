'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { Dialog } from '@subfloor/react'
import { useWords } from '#words'
import { KeyboardRoom } from './KeyboardRoom.tsx'
import styles from './Sheet.module.scss'

type Props = {
  open: boolean
  onClose: () => void
  title: string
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

/**
 * A modal sheet on Subfloor's dialog (ADR 0007): focus moves in and back, Escape, the backdrop
 * and a swipe down on a phone close it, and the page behind is inert and does not scroll. Its
 * contents render only while it is open, so it starts fresh each time. Mark the field that should
 * take focus with `data-autofocus` (React's autoFocus runs before the dialog opens).
 */
export function Sheet({ open, onClose, title, children }: Props) {
  const { t } = useWords()

  const wide = useSyncExternalStore(subscribe, isWide, isWideOnServer)
  return (
    <Dialog
      className={styles.sheet}
      title={title}
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      placement={wide ? 'center' : 'bottom'}
      closeLabel={t.common.close}
      keepMounted={false}
    >
      <KeyboardRoom />
      {children}
    </Dialog>
  )
}
