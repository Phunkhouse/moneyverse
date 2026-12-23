'use client'

import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { clearDevice, countWaiting } from '@/app/_outbox/outbox.ts'
import { Banner, Button, Sheet } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { authClient } from '@/app/_lib/auth-client.ts'
import styles from './SignOutButton.module.scss'

const never = () => () => {}

/**
 * Signs out and clears what the app stored on this device. Entries still waiting to be sent would
 * be lost with it, so it asks first (ADR 0012), also when it cannot tell whether there are any. Until
 * the page has loaded its scripts a press would be lost, so the button waits for them.
 */
export function SignOutButton() {
  const { t } = useWords()

  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  /** Null when the device's storage could not be read. */
  const [waiting, setWaiting] = useState<number | null>(0)
  const [failed, setFailed] = useState(false)
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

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
    router.replace('/sign-in')
  }

  async function ask() {
    const count = await countWaiting()
    if (count === 0) return signOut()
    setWaiting(count)
    setAsking(true)
  }

  const problem = failed && (
    <Banner tone="problem">{t.outbox.signOutFailed}</Banner>
  )
  return (
    <>
      <Button variant="ghost" busy={busy} disabled={!ready} onClick={ask}>
        {t.auth.signOut}
      </Button>
      {!asking && problem}
      <Sheet
        open={asking}
        onClose={() => {
          setAsking(false)
          setFailed(false)
        }}
        title={t.outbox.signOutTitle}
      >
        <div className={styles.confirm}>
          <p>
            {waiting === null
              ? t.outbox.signOutUnknown
              : t.outbox.signOutWarning(waiting)}
          </p>
          {problem}
          <div className={styles.buttons}>
            <Button
              variant="ghost"
              onClick={() => setAsking(false)}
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
