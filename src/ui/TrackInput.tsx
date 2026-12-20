'use client'

import { useEffect } from 'react'
import { trackInput } from '@subfloor/core'

/**
 * Keeps the last input (`pointer` or `keyboard`) on <html> as `data-sf-input`, so focus rings show
 * only after a key (globals.scss, consumer-rules.md). Subfloor's dialogs start it too; this covers
 * pages without one, such as sign-in. Calling it twice does nothing.
 */
export function TrackInput() {
  useEffect(() => trackInput(), [])
  return null
}
