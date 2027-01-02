'use client'

import { unstable_rethrow } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from 'react'
import type { QuickAddData, TransactionItem } from '@/app/_lib/money.ts'
import type { WaitingEntry } from '@/app/_outbox/entry.ts'
import { remove, restore, start } from '@/app/_outbox/outbox.ts'
import { prepareOffline } from '@/app/_outbox/prepare.ts'
import { timeInPrague, todayInPrague } from '@/ui/format.ts'
import { CalculatorIcon } from '@/ui/kit/icons.tsx'
import { Sheet, Toast } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import type { Messages } from '@/ui/messages/index.ts'
import { refreshAction, undoAction } from './actions.ts'
import { LockedTransfer } from './LockedTransfer.tsx'
import { afterUndo, type Notice, type Shown } from './notice.ts'
import { QuickAddForm, type SheetUndo } from './QuickAddForm.tsx'

type Context = {
  /** Null until the user's accounts and categories have loaded, and in the server's HTML. */
  data: QuickAddData | null
  setData: (data: QuickAddData) => void
  /** Opens the sheet for a new transaction, or to edit `edit`. */
  open: (edit?: TransactionItem) => void
  /** Opens the sheet to change an entry that waits on this device. */
  openWaiting: (entry: WaitingEntry) => void
  notify: (notice: Notice) => void
  /** Closes the toast, before a sheet it would cover opens. */
  dismiss: () => void
  /** No sheet is open and no toast shows, so leaving the page interrupts nothing. */
  idle: boolean
}

const QuickAddContext = createContext<Context | null>(null)

const never = () => () => {}

/**
 * While React takes over a part of the page that the server drew, `data` is null, as it was there:
 * the part can arrive after the data. Otherwise React draws a list again, and a button drawn
 * disabled stays so (MON-107).
 */
export function useQuickAdd(): Context {
  const context = useContext(QuickAddContext)
  if (!context) throw new Error('useQuickAdd outside QuickAddProvider')
  const takenOver = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  return takenOver ? context : { ...context, data: null }
}

/**
 * Holds the quick add sheet and its toast for the whole app shell, and for the page shown when the
 * app opens without a connection (`offlinePage`), which has no server data to refresh.
 */
export function QuickAddProvider({
  offlinePage = false,
  children,
}: {
  offlinePage?: boolean
  children: ReactNode
}) {
  const { t } = useWords()

  const [data, setData] = useState<QuickAddData | null>(null)
  // `session` changes on every opening, so the form starts fresh with a new transaction id.
  const [session, setSession] = useState<{
    key: number
    edit?: TransactionItem
    waiting?: WaitingEntry
  } | null>(null)
  const [calculating, setCalculating] = useState(false)
  const [notice, setNotice] = useState<Shown | null>(null)
  const [, startUndo] = useTransition()

  const open = useCallback((edit?: TransactionItem) => {
    setNotice(null)
    setCalculating(false)
    setSession({ key: Date.now(), edit })
  }, [])
  const openWaiting = useCallback((waiting: WaitingEntry) => {
    setNotice(null)
    setCalculating(false)
    setSession({ key: Date.now(), waiting })
  }, [])
  const close = useCallback(() => setSession(null), [])
  const dismiss = useCallback(() => setNotice(null), [])
  // Each toast's own key, so a new one always opens afresh.
  const lastId = useRef(0)
  const notify = useCallback(
    (next: Notice) => setNotice({ ...next, id: ++lastId.current }),
    [],
  )

  // Entries waiting on this device are sent while the app is open (ADR 0012).
  const userId = data?.userId
  useEffect(
    () =>
      userId
        ? // Cut off, the screen shows the entries when it next loads.
          start(userId, () => {
            if (!offlinePage) void refreshAction().catch(() => {})
          })
        : undefined,
    [userId, offlinePage],
  )

  // The toast stays after Undo and says what happened; a failure is a new toast that stays.
  const undo = () => {
    const shown = notice
    if (!shown?.undo) return
    const run = shown.undo
    startUndo(async () => {
      let result
      try {
        result = await run()
      } catch (error) {
        unstable_rethrow(error)
        result = { message: t.outbox.needsConnection, problem: true }
      }
      const nextId = ++lastId.current
      setNotice((current) => afterUndo(current, shown.id, result, nextId))
    })
  }

  const idle = session === null && notice === null

  // An app left open shows the day it was loaded on. Looked at again on a new day, it loads the
  // screen anew (MON-131), and so once an automatic payment's time has passed (ADR 0010), but not under an open sheet; saving there does that anyway.
  const loadedOn = data?.today
  const automaticNext = data?.automaticNext ?? null
  useEffect(() => {
    if (!loadedOn || !idle || offlinePage) return
    let asked = false
    const look = () => {
      if (asked || document.visibilityState !== 'visible') return
      const recorded = automaticNext !== null && automaticNext <= timeInPrague()
      if (loadedOn === todayInPrague() && !recorded) return
      asked = true
      // Without a connection, or with this device's clock ahead, it is tried again the next time.
      void refreshAction()
        .catch(() => {})
        .finally(() => {
          asked = false
        })
    }
    // A sheet or toast may have been in the way.
    look()
    document.addEventListener('visibilitychange', look)
    // A window on a computer can stay visible all night.
    window.addEventListener('focus', look)
    return () => {
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('focus', look)
    }
  }, [loadedOn, automaticNext, idle, offlinePage])

  const value = useMemo(
    () => ({ data, setData, open, openWaiting, notify, dismiss, idle }),
    [data, open, openWaiting, notify, dismiss, idle],
  )
  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <Sheet
        open={session !== null}
        onClose={close}
        title={
          session?.edit?.locked
            ? t.quickAdd.transfer
            : session?.edit || session?.waiting
              ? t.quickAdd.editTitle
              : t.quickAdd.newTitle
        }
        toggle={
          session && !session.edit?.locked && data && canEnter(data, session)
            ? {
                label: t.quickAdd.calculator,
                icon: <CalculatorIcon />,
                pressed: calculating,
                onClick: () => setCalculating(!calculating),
              }
            : undefined
        }
      >
        {session?.edit?.locked && (
          <LockedTransfer
            item={session.edit}
            onDeleted={(message) => {
              close()
              notify({ message })
            }}
          />
        )}
        {session && !session.edit?.locked && data && (
          <QuickAddForm
            key={session.key}
            data={data}
            edit={session.edit}
            waiting={session.waiting}
            calculating={calculating}
            onCalculating={() => setCalculating(true)}
            onSaved={({ message, undo: op }) => {
              close()
              notify({
                message,
                undo: op && (() => undoSheet(t, op)),
              })
            }}
          />
        )}
      </Sheet>
      {notice && (
        <Toast
          key={notice.id}
          message={notice.message}
          tone={notice.problem ? 'problem' : 'done'}
          action={
            notice.undo ? { label: t.quickAdd.undo, onClick: undo } : undefined
          }
          onClose={() => setNotice(null)}
        />
      )}
    </QuickAddContext.Provider>
  )
}

/** Without an account to take it from there is no amount to enter, as in QuickAddForm. */
const canEnter = (
  data: QuickAddData,
  entry: { edit?: TransactionItem; waiting?: WaitingEntry },
) =>
  !!entry.edit || !!entry.waiting || data.accounts.some((a) => !a.valueTracked)

async function undoSheet(t: Messages, op: SheetUndo) {
  const undone = { message: t.quickAdd.undone }
  if (op.type === 'requeue') {
    await restore(op.entry)
    return undone
  }
  if (op.type === 'withdraw' && (await remove(op.id).catch(() => false)))
    return undone
  const result = await undoAction(
    op.type === 'withdraw' ? { type: 'delete', id: op.id } : op,
  )
  return result.status === 'ok'
    ? undone
    : { message: result.message, problem: true }
}

/**
 * Rendered by the server inside <Suspense>: hands the loaded data to the provider, and keeps it on
 * the device for opening the app without a connection.
 */
export function ProvideQuickAddData({ data }: { data: QuickAddData }) {
  const { setData } = useQuickAdd()
  const { version } = useWords()
  useEffect(() => {
    setData(data)
    void prepareOffline(data, version)
  }, [data, setData, version])
  return null
}
