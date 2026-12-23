import 'server-only'
import { actionWords } from './action-words.ts'
import { MoneyError } from '@/server/money/types.ts'

/** What a form's server action returns to `useActionState`. Messages are for display, in the user's language. */
export type FormState =
  | { status: 'idle' }
  | { status: 'ok' }
  | {
      status: 'error'
      message: string
      fields?: Record<string, string>
      /** What was submitted: React resets a form after its action, so fields show these again. */
      values?: Record<string, string>
    }
  | {
      /** Nothing is saved yet: the balance would change, in the account's currency (MON-69). */
      status: 'confirm'
      before: number
      after: number
      /** Sent back as `confirmed` to agree to exactly this change. */
      token: string
      values?: Record<string, string>
    }

export const idle: FormState = { status: 'idle' }

/** Maps a failure to a message the user can act on; unexpected errors are logged, not shown. */
export async function formError(
  error: unknown,
  conflict?: string,
): Promise<FormState> {
  const { t } = await actionWords()
  if (error instanceof MoneyError) {
    const message =
      error.code === 'NOT_FOUND'
        ? t.forms.notFound
        : error.code === 'CONFLICT'
          ? (conflict ?? t.forms.invalid)
          : t.forms.invalid
    return { status: 'error', message }
  }
  console.error(
    'Form action failed:',
    error instanceof Error ? error.message : error,
  )
  return { status: 'error', message: t.forms.failed }
}

/** Keeps the submitted text fields on an error or a question, so the user does not retype them. */
export function withValues(state: FormState, formData: FormData): FormState {
  if (state.status !== 'error' && state.status !== 'confirm') return state
  const values: Record<string, string> = {}
  for (const [key, value] of formData) {
    // A picture is long, and the form still has it.
    if (typeof value === 'string' && !key.startsWith('$') && key !== 'picture')
      values[key] = value
  }
  return { ...state, values }
}

export function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}
