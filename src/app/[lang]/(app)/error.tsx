'use client'

import { Button, ButtonLink, Card, EmptyState } from '@/ui/kit/index.ts'
import { AlertIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { errorDigest } from '@/app/_components/error-digest.ts'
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
  const { t } = useWords()

  const digest = errorDigest(error)
  return (
    <Screen title={t.error.title}>
      <Card>
        <EmptyState
          icon={<AlertIcon />}
          title={t.error.failed}
          action={
            <div className={styles.actions}>
              <Button onClick={retry}>{t.error.retry}</Button>
              <ButtonLink href="/" variant="ghost">
                {t.error.home}
              </ButtonLink>
            </div>
          }
        >
          {t.error.body}
          {digest && (
            <>
              <br />
              {t.error.code(digest)}
            </>
          )}
        </EmptyState>
      </Card>
    </Screen>
  )
}
