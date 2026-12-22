import type { Metadata } from 'next'
import { ButtonLink } from '@/ui/kit/ButtonLink.tsx'
import { cs } from '@/ui/messages.ts'
import { AuthPanel } from './_components/AuthPanel.tsx'

export const metadata: Metadata = { title: cs.notFound.title }

export default function NotFound() {
  return (
    <AuthPanel title={cs.notFound.title} lead={cs.notFound.body}>
      <ButtonLink href="/" block>
        {cs.notFound.home}
      </ButtonLink>
    </AuthPanel>
  )
}
