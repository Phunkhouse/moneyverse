import type { Metadata } from 'next'
import { cs } from '@/ui/messages.ts'
import { AuthPanel } from '../_components/AuthPanel.tsx'
import { SignIn } from './SignIn.tsx'

export const metadata: Metadata = { title: cs.auth.signInTitle }

/** Sign-in as a seeded person; the route itself checks again (development only). */
const devSignIn =
  process.env.NODE_ENV === 'development' && process.env.DEV_SIGN_IN === '1'

export default function SignInPage() {
  return (
    <AuthPanel
      title={cs.auth.signInTitle}
      lead={cs.auth.signInLead}
      foot={cs.auth.inviteOnly}
    >
      <SignIn />
      {devSignIn && <a href="/prihlaseni/ukazka">Ukázková data (jen vývoj)</a>}
    </AuthPanel>
  )
}
