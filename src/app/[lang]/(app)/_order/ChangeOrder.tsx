'use client'

import { unstable_rethrow } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { OrderedList } from '@/server/money/account-order.ts'
import type { AccountLook } from '@/server/money/types.ts'
import {
  AccountMark,
  Banner,
  Button,
  IconButton,
  Note,
  OrderList,
  Sheet,
} from '@/ui/kit/index.ts'
import { OrderIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { saveOrderAction } from './actions.ts'
import styles from './order.module.scss'

export type OrderedAccount = AccountLook & {
  id: string
  name: string
  picture: string | null
}

type Props = {
  list: OrderedList
  /** The parts accounts are ordered within, in the current order: Účty's groups, or all in one. */
  sections: { title: string; accounts: OrderedAccount[] }[]
  /** Přehled shows only this many. */
  shown?: number
  /** Přehled has the user's order, so it can go back to picking accounts itself. */
  arranged?: boolean
}

/** The button and sheet to put accounts in one's own order (MON-72). Nothing is saved until Save. */
export function ChangeOrder(props: Props) {
  const { t } = useWords()

  const [open, setOpen] = useState(false)
  // A new dialog each time: Subfloor's stays scrolled where it was last closed.
  const [opened, setOpened] = useState(0)
  const show = () => {
    setOpened(opened + 1)
    setOpen(true)
  }
  const button =
    props.list === 'overview' ? (
      <IconButton label={t.order.change} onClick={show}>
        <OrderIcon />
      </IconButton>
    ) : (
      <Button variant="ghost" onClick={show}>
        <OrderIcon />
        <span>{t.order.change}</span>
      </Button>
    )
  return (
    <>
      {button}
      <Sheet
        key={opened}
        open={open}
        onClose={() => setOpen(false)}
        title={t.order.title}
      >
        <OrderForm {...props} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  )
}

function OrderForm({
  list,
  sections,
  shown,
  arranged = false,
  onDone,
}: Props & { onDone: () => void }) {
  const { t } = useWords()

  const [order, setOrder] = useState(() =>
    sections.map((s) => s.accounts.map((a) => a.id)),
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const [clearing, startClearing] = useTransition()

  const save = async (ids: string[] | null) => {
    setError(null)
    try {
      const result = await saveOrderAction(list, ids)
      if (result.status === 'error') setError(result.message)
      else onDone()
    } catch (failure) {
      unstable_rethrow(failure)
      setError(t.outbox.needsConnection)
    }
  }
  return (
    <div className={styles.order}>
      <Note>{shown ? t.order.overviewHint(shown) : t.order.accountsHint}</Note>
      {sections.map(({ title, accounts }, index) => {
        const byId = new Map(accounts.map((a) => [a.id, a]))
        return (
          <section key={title}>
            {sections.length > 1 && <h3>{title}</h3>}
            <OrderList
              label={title}
              items={order[index].map((id) => {
                const account = byId.get(id)!
                return {
                  id,
                  name: account.name,
                  lead: <AccountMark account={account} />,
                }
              })}
              onChange={(ids) => setOrder(order.with(index, ids))}
              cut={
                shown ? { after: shown, label: t.order.notShown } : undefined
              }
            />
          </section>
        )
      })}
      {error && <Banner tone="problem">{error}</Banner>}
      <div className={styles.foot}>
        {arranged && (
          <Button
            variant="ghost"
            busy={clearing}
            disabled={saving}
            onClick={() => startClearing(() => save(null))}
          >
            {t.order.automatic}
          </Button>
        )}
        <Button
          block
          busy={saving}
          disabled={clearing}
          onClick={() => startSaving(() => save(order.flat()))}
        >
          {t.common.save}
        </Button>
      </div>
    </div>
  )
}
