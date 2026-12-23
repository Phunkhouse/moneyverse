import type { Language } from '@/server/language.ts'
import { cs } from './cs.ts'
import { en } from './en.ts'

/** What every language has to say: a text missing in one fails the type check (ADR 0016). */
export type Messages = typeof cs

export const messages: Record<Language, Messages> = { en, cs }
