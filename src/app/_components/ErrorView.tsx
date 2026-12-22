'use client'

import { Button } from '@/ui/kit/Button.tsx'
import { ButtonLink } from '@/ui/kit/ButtonLink.tsx'
import { useWords } from '#words'
import { AuthPanel } from './AuthPanel.tsx'
import { errorDigest } from './error-digest.ts'

/**
 * The Czech error screen. Server errors reach the browser without their message (Next hides it
 * in production); the digest matches the line in the Vercel logs.
 */
export function ErrorView({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const { t } = useWords()

  const digest = errorDigest(error)
  return (
    <AuthPanel
      title={t.error.title}
      lead={`${t.error.failed}. ${t.error.body}`}
      foot={digest ? t.error.code(digest) : undefined}
    >
      <Button block onClick={retry}>
        {t.error.retry}
      </Button>
      <ButtonLink href="/" variant="ghost" block>
        {t.error.home}
      </ButtonLink>
    </AuthPanel>
  )
}
