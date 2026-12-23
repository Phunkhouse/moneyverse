import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { useWords } from '#words'
import { AuthPanel } from '@/app/_components/AuthPanel.tsx'
import { AcceptInvite } from './AcceptInvite.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.auth.inviteTitle }
}

export default function InvitePage() {
  const { t } = useWords()

  return (
    <AuthPanel title={t.auth.inviteHeading} lead={t.auth.inviteLead}>
      <AcceptInvite />
    </AuthPanel>
  )
}
