'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { todayInPrague } from '@/ui/format.ts'
import { Button, Card, Note } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../(app)/_quickadd/QuickAddProvider.tsx'
import { WaitingList } from '../(app)/_quickadd/WaitingEntries.tsx'
import { AuthPanel } from '../_components/AuthPanel.tsx'
import { getServerState, getState, subscribe } from '../_outbox/outbox.ts'
import { readForm } from '../_outbox/store.ts'

/** How often the page looks whether the app can be reached again. */
const LOOK = 15_000

const openApp = () => window.location.replace('/')

/** Quick add and the waiting entries, from what the device remembers. */
export function OfflineScreen() {
  const { data, setData, open, idle } = useQuickAdd()
  const { entries } = useSyncExternalStore(subscribe, getState, getServerState)
  // Null until the device has been asked.
  const [known, setKnown] = useState<boolean | null>(null)

  useEffect(() => {
    readForm()
      .catch(() => undefined)
      .then((form) => {
        setKnown(!!form)
        // Stored on an earlier day.
        if (form) setData({ ...form, today: todayInPrague() })
      })
  }, [setData])

  // Back to the app once it can be reached, but never away from an open sheet or a toast's Undo.
  useEffect(() => {
    if (!idle) return
    let left = false
    const look = async () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      if ((await reachable()) && !left) openApp()
    }
    const timer = setInterval(look, LOOK)
    window.addEventListener('online', look)
    document.addEventListener('visibilitychange', look)
    return () => {
      left = true
      clearInterval(timer)
      window.removeEventListener('online', look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [idle])

  return (
    <AuthPanel
      title={cs.outbox.pageTitle}
      lead={known === false ? cs.outbox.pageEmpty : cs.outbox.pageLead}
    >
      {known !== false && (
        <Button block disabled={!data} onClick={() => open()}>
          {cs.nav.add}
        </Button>
      )}
      <Button block variant="ghost" onClick={openApp}>
        {cs.outbox.retry}
      </Button>
      {entries.length > 0 && (
        <Card title={cs.outbox.title}>
          <WaitingList entries={entries} />
          <Note>{cs.outbox.hint}</Note>
        </Card>
      )}
    </AuthPanel>
  )
}

/** Asks for a small public file: a network's own sign-in page does not pass for it. */
async function reachable() {
  try {
    const response = await fetch('/manifest.webmanifest', {
      method: 'HEAD',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    })
    return (
      response.ok &&
      !!response.headers.get('content-type')?.includes('manifest')
    )
  } catch {
    return false
  }
}
