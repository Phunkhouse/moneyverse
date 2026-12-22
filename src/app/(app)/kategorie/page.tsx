import type { Metadata } from 'next'
import { Suspense } from 'react'
import { categoriesOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { cs } from '@/ui/messages.ts'
import { Screen } from '../_shell/Screen.tsx'
import { AddCategory, Categories } from './Categories.tsx'
import { CategoriesSkeleton } from './CategoriesSkeleton.tsx'

export const metadata: Metadata = { title: cs.categories.title }

export default function CategoriesPage() {
  return (
    <Screen
      title={cs.categories.title}
      subtitle={cs.categories.subtitle}
      back={{ href: '/nastaveni', label: cs.settings.backTo }}
      actions={<AddCategory />}
    >
      <Suspense fallback={<CategoriesSkeleton />}>
        <CategoriesData />
      </Suspense>
    </Screen>
  )
}

async function CategoriesData() {
  const user = await requireUser()
  const categories = await categoriesOf(user.id)
  return (
    <Categories
      categories={categories
        .map(({ id, kind, name, icon, archived }) => ({
          id,
          kind,
          name,
          icon,
          archived,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'cs'))}
    />
  )
}
