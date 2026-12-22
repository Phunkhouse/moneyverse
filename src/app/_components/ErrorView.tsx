'use client'

import { Button } from '@/ui/kit/Button.tsx'
import { ButtonLink } from '@/ui/kit/ButtonLink.tsx'
import { cs } from '@/ui/messages.ts'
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
  const digest = errorDigest(error)
  return (
    <AuthPanel
      title={cs.error.title}
      lead={`${cs.error.failed}. ${cs.error.body}`}
      foot={digest ? cs.error.code(digest) : undefined}
    >
      <Button block onClick={retry}>
        {cs.error.retry}
      </Button>
      <ButtonLink href="/" variant="ghost" block>
        {cs.error.home}
      </ButtonLink>
    </AuthPanel>
  )
}
