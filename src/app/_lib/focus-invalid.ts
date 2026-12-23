'use client'

import { useEffect, type RefObject } from 'react'
import type { FormState } from './forms.ts'

/** After a failed save, goes to the first wrong field: with Save always in view, it may be out of it. */
export function useFocusInvalid(
  form: RefObject<HTMLFormElement | null>,
  state: FormState,
) {
  useEffect(() => {
    if (state.status !== 'error' || !state.fields) return
    form.current
      ?.querySelector<HTMLElement>(
        ':is(input, select, textarea)[aria-invalid="true"]',
      )
      ?.focus()
  }, [form, state])
}
