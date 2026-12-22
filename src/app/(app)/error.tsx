'use client'

import { Button, ButtonLink, Card, EmptyState } from '@/ui/kit/index.ts'
import { AlertIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { errorDigest } from '../_components/error-digest.ts'
import styles from './error.module.scss'
import { Screen } from './_shell/Screen.tsx'

// A failing screen inside the app keeps the navigation, so the other tabs stay usable.
export default function AppError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const digest = errorDigest(error)
  return (
    <Screen title={cs.error.title}>
      <Card>
        <EmptyState
          icon={<AlertIcon />}
          title={cs.error.failed}
          action={
            <div className={styles.actions}>
              <Button onClick={retry}>{cs.error.retry}</Button>
              <ButtonLink href="/" variant="ghost">
                {cs.error.home}
              </ButtonLink>
            </div>
          }
        >
          {cs.error.body}
          {digest && (
            <>
              <br />
              {cs.error.code(digest)}
            </>
          )}
        </EmptyState>
      </Card>
    </Screen>
  )
}
