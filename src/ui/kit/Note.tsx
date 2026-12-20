import { Note as SubfloorNote } from '@subfloor/react'
import type { ComponentProps } from 'react'

/**
 * A small line under or beside content: "nothing yet" with no box, a footnote, or an error
 * outside a form field (`tone="problem"`). Subfloor's Note (ADR 0007).
 */
export function Note(props: ComponentProps<typeof SubfloorNote>) {
  return <SubfloorNote {...props} />
}
