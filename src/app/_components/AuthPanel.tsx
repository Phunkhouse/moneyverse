import type { ReactNode } from 'react'
import { Brand } from '@/ui/brand/Brand.tsx'
import styles from './AuthPanel.module.scss'

type Props = {
  title: string
  lead: string
  foot?: ReactNode
  children: ReactNode
}

/** A screen outside the app shell, straight on the page: sign-in, invites, errors. */
export function AuthPanel({ title, lead, foot, children }: Props) {
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <Brand size={72} fontSize="28px" />
        <div className={styles.text}>
          <h1>{title}</h1>
          <p>{lead}</p>
        </div>
        <div className={styles.actions}>{children}</div>
        {foot && <p className={styles.foot}>{foot}</p>}
      </div>
    </main>
  )
}
