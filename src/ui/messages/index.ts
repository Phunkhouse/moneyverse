import type { Version } from '@/server/language.ts'
import { cs } from './cs.ts'
import { en, enComma } from './en.ts'

/** What every language has to say: a text missing in one fails the type check (ADR 0016). */
export type Messages = typeof cs

export const messages: Record<Version, Messages> = {
  en,
  'en-comma': enComma,
  cs,
}
