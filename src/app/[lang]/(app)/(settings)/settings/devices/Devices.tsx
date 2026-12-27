'use client'

import { unstable_rethrow } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Banner, Button, Note, Sheet } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import {
  endOtherSessionsAction,
  endSessionAction,
  removePasskeyAction,
} from './actions.ts'
import styles from './devices.module.scss'

type Item = { id: string; name: string; detail?: string }

type Props = {
  devices: (Item & { current: boolean })[]
  passkeys: Item[]
}

/** Where the user is signed in and their passkeys, to end what a lost device could still use (MON-136). */
export function Devices({ devices, passkeys }: Props) {
  const { t } = useWords()

  const [pending, startTransition] = useTransition()
  /** The row whose button was pressed, or 'others'. */
  const [busy, setBusy] = useState<string | null>(null)
  const [said, setSaid] = useState<{
    tone: 'done' | 'problem'
    text: string
  } | null>(null)
  const [removing, setRemoving] = useState<Item | null>(null)
  const others = devices.filter((d) => !d.current)

  function run(which: string, work: () => Promise<string | null>) {
    setSaid(null)
    setBusy(which)
    startTransition(async () => {
      try {
        const done = await work()
        setSaid(
          done === null
            ? { tone: 'problem', text: t.devices.lastPasskey }
            : { tone: 'done', text: done },
        )
      } catch (error) {
        unstable_rethrow(error)
        setSaid({ tone: 'problem', text: t.devices.failed })
      }
      setRemoving(null)
    })
  }

  return (
    <div className={styles.sections}>
      {said && <Banner tone={said.tone}>{said.text}</Banner>}
      <section>
        <h3>{t.devices.signedIn}</h3>
        <ul>
          {devices.map((device) => (
            <li key={device.id}>
              <Words {...device} />
              {!device.current && (
                <Button
                  variant="ghost"
                  aria-label={t.devices.signOutOne(device.name)}
                  busy={pending && busy === device.id}
                  disabled={pending}
                  onClick={() =>
                    run(device.id, async () => {
                      await endSessionAction(device.id)
                      return t.devices.signedOut(device.name)
                    })
                  }
                >
                  {t.devices.signOut}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {others.length > 1 && (
          <Button
            variant="ghost"
            className={styles.start}
            busy={pending && busy === 'others'}
            disabled={pending}
            onClick={() =>
              run('others', async () => {
                await endOtherSessionsAction()
                return t.devices.othersSignedOut
              })
            }
          >
            {t.devices.signOutOthers}
          </Button>
        )}
        <Note>{t.devices.keptNames}</Note>
      </section>
      <section>
        <h3>{t.devices.passkeys}</h3>
        <ul>
          {passkeys.map((passkey) => (
            <li key={passkey.id}>
              <Words {...passkey} />
              {passkeys.length > 1 && (
                <Button
                  variant="ghost"
                  aria-label={t.devices.removeOne(
                    passkey.name,
                    passkey.detail ?? '',
                  )}
                  disabled={pending}
                  onClick={() => setRemoving(passkey)}
                >
                  {t.devices.remove}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Note>
          {passkeys.length > 1
            ? t.devices.passkeysHint
            : t.devices.onlyPasskeyHint}
        </Note>
      </section>
      <Sheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t.devices.removeTitle}
      >
        {removing && (
          <div className={styles.confirm}>
            <p>
              <strong>{removing.name}</strong>
              {removing.detail && ` · ${removing.detail}`}
            </p>
            <p>{t.devices.removeBody}</p>
            <div className={styles.buttons}>
              <Button
                variant="ghost"
                onClick={() => setRemoving(null)}
                disabled={pending}
              >
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                busy={pending}
                onClick={() =>
                  run(removing.id, async () =>
                    (await removePasskeyAction(removing.id))
                      ? t.devices.removed
                      : null,
                  )
                }
              >
                {t.devices.removeConfirm}
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}

const Words = ({ name, detail }: Item) => (
  <p>
    {name}
    {detail && <span>{detail}</span>}
  </p>
)
