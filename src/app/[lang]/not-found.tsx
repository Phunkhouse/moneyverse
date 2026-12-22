import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { ButtonLink } from '@/ui/kit/ButtonLink.tsx'
import { useWords } from '#words'
import { AuthPanel } from '@/app/_components/AuthPanel.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.notFound.title }
}

export default function NotFound() {
  const { t } = useWords()

  return (
    <AuthPanel title={t.notFound.title} lead={t.notFound.body}>
      <ButtonLink href="/" block>
        {t.notFound.home}
      </ButtonLink>
    </AuthPanel>
  )
}
