import type { Metadata } from 'next'
import { Suspense } from 'react'
import { categoriesOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { cs } from '@/ui/messages.ts'
import { HeaderAddButton } from '../_shell/HeaderAddButton.tsx'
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
      actions={
        <Suspense fallback={<HeaderAddButton label={cs.categories.add} />}>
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
  const user = await requireUser()
  const categories = await categoriesOf(user.id)
  return (
    <AddCategory
      mains={categories
        .filter((c) => !c.parentId && !c.archived)
        .map(({ id, kind, name, icon }) => ({ id, kind, name, icon }))
        .sort((a, b) => a.name.localeCompare(b.name, 'cs'))}
    />
  )
}

async function CategoriesData() {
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
          parentId: c.parentId,
          archived: c.archived,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'cs'))}
    />
  )
}
