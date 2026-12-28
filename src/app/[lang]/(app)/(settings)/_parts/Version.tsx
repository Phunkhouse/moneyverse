import { todayInPrague } from '@/ui/format.ts'
import { useWords } from '#words'
import styles from './settings.module.scss'

const COMMITS = 'https://github.com/Phunkhouse/moneyverse/commit/'

/** The version in use, its commit and the day it was built (docs/runbook.md, "Versions"). */
export function Version() {
  const { t, formatDate } = useWords()
  const commit = process.env.BUILD_COMMIT
  const text = [
    t.settings.version(process.env.BUILD_NUMBER!),
    ...(commit ? [commit.slice(0, 7)] : []),
    formatDate(todayInPrague(new Date(process.env.BUILD_TIME!))),
  ].join(' · ')
  return (
    <p className={styles.version}>
      {commit ? <a href={COMMITS + commit}>{text}</a> : text}
    </p>
  )
}
