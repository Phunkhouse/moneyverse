// Invented exchange rates near real levels, so the seed needs no network. Weekends and a few
// holidays take the previous list, like ČNB's. Today has no list yet: amounts dated today convert
// at the last known rate and are marked, as every morning before ČNB publishes.
import type { Db } from '../src/server/db/client.ts'
import { exchangeRate, exchangeRateDay } from '../src/server/db/schema.ts'
import { addDays } from '../src/server/money/calendar.ts'
import type { Day } from '../src/server/money/types.ts'

const HOLIDAYS = new Set(['01-01', '05-01', '07-06', '12-24', '12-25', '12-26'])

function hasList(day: Day): boolean {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
  return weekday !== 0 && weekday !== 6 && !HOLIDAYS.has(day.slice(5))
}

/** CZK in thousandths for one unit: slow waves, the same for the same day on every reset. */
export function inventedRateMilli(currency: 'EUR' | 'USD', day: Day): number {
  const n = Date.parse(`${day}T00:00:00Z`) / 86_400_000
  return currency === 'EUR'
    ? Math.round(24_700 + 420 * Math.sin(n / 95) + 60 * Math.sin(n / 6))
    : Math.round(21_600 + 900 * Math.sin(n / 130) + 110 * Math.sin(n / 7))
}

export async function writeRates(db: Db, from: Day, today: Day) {
  let first = from
  while (!hasList(first)) first = addDays(first, -1)
  const rates: (typeof exchangeRate.$inferInsert)[] = []
  const days: (typeof exchangeRateDay.$inferInsert)[] = []
  let validFor = first
  for (let day = first; day < today; day = addDays(day, 1)) {
    if (hasList(day)) {
      validFor = day
      for (const currency of ['EUR', 'USD'] as const) {
        rates.push({
          validFor,
          currency,
          amount: 1,
          rateMilli: inventedRateMilli(currency, day),
        })
      }
    }
    days.push({ day, validFor })
  }
  for (let i = 0; i < rates.length; i += 500)
    await db.insert(exchangeRate).values(rates.slice(i, i + 500))
  for (let i = 0; i < days.length; i += 500)
    await db.insert(exchangeRateDay).values(days.slice(i, i + 500))
}
