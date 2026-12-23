'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { clearDevice, countWaiting } from '@/app/_outbox/outbox.ts'
import { Banner, Button, Sheet } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { authClient } from '@/app/_lib/auth-client.ts'
import styles from './SignOutButton.module.scss'

/**
 * Signs out and clears what the app stored on this device. Entries still waiting to be sent would
 * be lost with it, so it asks first (ADR 0012).
 */
export function SignOutButton() {
  const { t } = useWords()

  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(0)
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setBusy(true)
    setFailed(false)
    // Only the server can end the session: without it nothing is cleared.
    const result = await authClient.signOut().catch(() => null)
    if (!result || result.error) {
      setBusy(false)
      setFailed(true)
      return
    }
    await clearDevice()
    router.replace('/prihlaseni')
  }

  async function ask() {
    const count = await countWaiting()
    if (count > 0) setWaiting(count)
    else await signOut()
  }

  const problem = failed && (
    <Banner tone="problem">{t.outbox.signOutFailed}</Banner>
  )
  return (
    <>
      <Button variant="ghost" busy={busy} onClick={ask}>
        {t.auth.signOut}
      </Button>
      {waiting === 0 && problem}
      <Sheet
        open={waiting > 0}
        onClose={() => {
          setWaiting(0)
          setFailed(false)
        }}
        title={t.outbox.signOutTitle}
      >
        <div className={styles.confirm}>
          <p>{t.outbox.signOutWarning(waiting)}</p>
          {problem}
          <div className={styles.buttons}>
            <Button
              variant="ghost"
              onClick={() => setWaiting(0)}
              disabled={busy}
            >
              {t.common.cancel}
            </Button>
            <Button variant="danger" busy={busy} onClick={signOut}>
              {t.outbox.signOutConfirm}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
