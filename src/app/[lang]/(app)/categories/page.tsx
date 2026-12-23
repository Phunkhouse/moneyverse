import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { Suspense } from 'react'
import { categoriesOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { useWords } from '#words'
import { HeaderAddButton } from '../_shell/HeaderAddButton.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { AddCategory, Categories } from './Categories.tsx'
import { CategoriesSkeleton } from './CategoriesSkeleton.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.categories.title }
}

export default function CategoriesPage() {
  const { t } = useWords()

  return (
    <Screen
      title={t.categories.title}
      subtitle={t.categories.subtitle}
      back={{ href: '/settings', label: t.settings.backTo }}
      actions={
        <Suspense fallback={<HeaderAddButton label={t.categories.add} />}>
          <AddCategoryData />
        </Suspense>
      }
    >
      <Suspense fallback={<CategoriesSkeleton />}>
        <CategoriesData />
      </Suspense>
    </Screen>
  )
}

async function AddCategoryData() {
  const { compareNames } = await getWords()
  const user = await requireUser()
  const categories = await categoriesOf(user.id)
  return (
    <AddCategory
      mains={categories
        .filter((c) => !c.parentId && !c.archived)
        .map(({ id, kind, name, icon, color }) => ({
          id,
          kind,
          name,
          icon,
          color,
        }))
        .sort((a, b) => compareNames(a.name, b.name))}
    />
  )
}

async function CategoriesData() {
  const { compareNames } = await getWords()
  const user = await requireUser()
  const categories = await categoriesOf(user.id)
  return (
    <Categories
      categories={categories
        .map((c) => ({
          id: c.id,
          kind: c.kind,
          name: c.name,
          fullName: c.fullName,
          icon: c.icon,
          color: c.color,
          ownColor: c.ownColor,
          parentId: c.parentId,
          archived: c.archived,
        }))
        .sort((a, b) => compareNames(a.name, b.name))}
    />
  )
}
