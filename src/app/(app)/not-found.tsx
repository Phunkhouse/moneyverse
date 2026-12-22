import { ButtonLink, Card, EmptyState } from '@/ui/kit/index.ts'
import { SearchIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { Screen } from './_shell/Screen.tsx'

/** A missing record inside the app (for example another user's account id): keeps the shell. */
export default function AppNotFound() {
  return (
    <Screen title={cs.notFound.title}>
      <Card>
        <EmptyState
          icon={<SearchIcon />}
          title={cs.notFound.empty}
          action={<ButtonLink href="/">{cs.notFound.home}</ButtonLink>}
        >
          {cs.notFound.body}
        </EmptyState>
      </Card>
    </Screen>
  )
}
