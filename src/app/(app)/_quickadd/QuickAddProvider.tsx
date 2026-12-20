'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'
import type { QuickAddData, TransactionItem } from '@/app/_lib/money.ts'
import { Sheet, Toast } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { undoAction } from './actions.ts'
import { afterUndo, type Notice, type Shown } from './notice.ts'
import { QuickAddForm } from './QuickAddForm.tsx'

type Context = {
  /** Null until the user's accounts and categories have loaded. */
  data: QuickAddData | null
  setData: (data: QuickAddData) => void
  /** Opens the sheet for a new transaction, or to edit `edit`. */
  open: (edit?: TransactionItem) => void
  notify: (notice: Notice) => void
}

const QuickAddContext = createContext<Context | null>(null)

export function useQuickAdd(): Context {
  const context = useContext(QuickAddContext)
  if (!context) throw new Error('useQuickAdd outside QuickAddProvider')
  return context
}

/** Holds the quick add sheet and its toast for the whole app shell. */
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<QuickAddData | null>(null)
  // `session` changes on every opening, so the form starts fresh with a new transaction id.
  const [session, setSession] = useState<{
    key: number
    edit?: TransactionItem
  } | null>(null)
  const [notice, setNotice] = useState<Shown | null>(null)
  const [, startUndo] = useTransition()

  const open = useCallback((edit?: TransactionItem) => {
    setNotice(null)
    setSession({ key: Date.now(), edit })
  }, [])
  const close = useCallback(() => setSession(null), [])
  // Each toast's own key, so a new one always opens afresh.
  const lastId = useRef(0)
  const notify = useCallback(
    (next: Notice) => setNotice({ ...next, id: ++lastId.current }),
    [],
  )

  // The toast stays after Undo and says what happened; a failure is a new toast that stays.
  const undo = () => {
    const shown = notice
    if (!shown?.undo) return
    const run = shown.undo
    startUndo(async () => {
      const result = await run()
      const nextId = ++lastId.current
      setNotice((current) => afterUndo(current, shown.id, result, nextId))
    })
  }

  const value = useMemo(
    () => ({ data, setData, open, notify }),
    [data, open, notify],
  )
  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <Sheet
        open={session !== null}
        onClose={close}
        title={session?.edit ? cs.quickAdd.editTitle : cs.quickAdd.newTitle}
      >
        {session && data && (
          <QuickAddForm
            key={session.key}
            data={data}
            edit={session.edit}
            onSaved={({ message, undo: op }) => {
              close()
              notify({
                message,
                undo: async () => {
                  const result = await undoAction(op)
                  return result.status === 'ok'
                    ? { message: cs.quickAdd.undone }
                    : { message: result.message, problem: true }
                },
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
            notice.undo ? { label: cs.quickAdd.undo, onClick: undo } : undefined
          }
          onClose={() => setNotice(null)}
        />
      )}
    </QuickAddContext.Provider>
  )
}

/** Rendered by the server inside <Suspense>: hands the loaded data to the provider. */
export function ProvideQuickAddData({ data }: { data: QuickAddData }) {
  const { setData } = useQuickAdd()
  useEffect(() => setData(data), [data, setData])
  return null
}
