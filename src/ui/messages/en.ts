// The English texts (ADR 0016). MON-62 writes them all; until then this has what depends on
// counting and amounts, so the tests can check both languages, and takes the rest from Czech.
import type { Messages } from './index.ts'
import { cs } from './cs.ts'

/** English counting: 1 account, 0 or 2+ accounts. */
const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

export const en: Messages = {
  ...cs,
  forms: {
    ...cs.forms,
    amountInvalid: 'Enter an amount such as 1,234.50.',
    amountRange: 'Enter an amount from {min} to {max}.',
  },
  transactions: {
    ...cs.transactions,
    count: (n) => count(n, 'transaction'),
  },
  recurring: {
    ...cs.recurring,
    dayPayments: (n) => count(n, 'payment'),
  },
  charts: {
    ...cs.charts,
    months: (n) => count(n, 'month'),
  },
}
