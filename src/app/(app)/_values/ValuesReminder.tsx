import type { MonthValuesData } from '@/app/_lib/money.ts'
import { formatMonthName } from '@/ui/format.ts'
import { ClockIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { MonthValuesButton } from './MonthValues.tsx'
import styles from './reminder.module.scss'

/** W-5: once the month has turned, last month's investment values are due. */
export function ValuesReminder({
  data,
  beside = false,
  text = cs.values.due(formatMonthName(data.months[0]), data.dueCount),
}: {
  data: MonthValuesData
  /** Přehled: on a wide screen, a card beside net worth instead of a banner. */
  beside?: boolean
  /** Other words, on the page of a single account. */
  text?: string
}) {
  return (
    <section
      className={[styles.reminder, beside && styles.beside]
        .filter(Boolean)
        .join(' ')}
    >
      <span className={styles.icon}>
        <ClockIcon />
      </span>
      <p>{text}</p>
      {beside && <p className={styles.more}>{cs.values.cardBody}</p>}
      <MonthValuesButton
        data={data}
        label={cs.values.enterShort}
        variant="primary"
        month={data.months[0]}
      />
    </section>
  )
}
