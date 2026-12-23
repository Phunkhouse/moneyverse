import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { useWords } from '#words'
import { AuthPanel } from '@/app/_components/AuthPanel.tsx'
import { SignIn } from './SignIn.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.auth.signInTitle }
}

/**
 * Sign-in as a seeded person; the route itself checks again. Development only, so its link text
 * stays here and not in src/ui/messages/, which holds what users read.
 */
const devSignIn =
  process.env.NODE_ENV === 'development' && process.env.DEV_SIGN_IN === '1'

export default function SignInPage() {
  const { t } = useWords()

  return (
    <AuthPanel
      title={t.auth.signInTitle}
      lead={t.auth.signInLead}
      foot={t.auth.inviteOnly}
    >
      <SignIn />
      {devSignIn && (
        // A route, not a page: it signs in and redirects, so a full load is right.
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a href="/prihlaseni/ukazka">Ukázková data (jen vývoj)</a>
      )}
    </AuthPanel>
  )
}
