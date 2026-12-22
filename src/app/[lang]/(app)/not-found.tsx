import { ButtonLink, Card, EmptyState } from '@/ui/kit/index.ts'
import { SearchIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { Screen } from './_shell/Screen.tsx'

/** A missing record inside the app (for example another user's account id): keeps the shell. */
export default function AppNotFound() {
  const { t } = useWords()

  return (
    <Screen title={t.notFound.title}>
      <Card>
        <EmptyState
          icon={<SearchIcon />}
          title={t.notFound.empty}
          action={<ButtonLink href="/">{t.notFound.home}</ButtonLink>}
        >
          {t.notFound.body}
        </EmptyState>
      </Card>
    </Screen>
  )
}
