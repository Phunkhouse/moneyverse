'use server'

import { refresh } from 'next/cache'
import { createCategory, updateCategory } from '@/server/money/ledger.ts'
import {
  COLORS,
  type ColorName,
  ICONS,
  type IconName,
} from '@/server/money/types.ts'

import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import {
  formError,
  text,
  withValues,
  type FormState,
} from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'

async function readName(formData: FormData): Promise<string | FormState> {
  const { t } = await actionWords()
  const name = text(formData, 'name').trim()
  if (!name || name.length > 80) {
    return {
      status: 'error',
      message: t.forms.invalid,
      fields: { name: t.forms.nameRequired },
    }
  }
  return name
}

/** The chosen icon; anything else in the form means the default, or no change. */
function readIcon(formData: FormData): IconName | undefined {
  const icon = text(formData, 'icon')
  return ICONS.find((known) => known === icon)
}

/** The chosen colour; '' follows the main category or the icon, and anything else changes nothing. */
function readColor(formData: FormData): ColorName | null | undefined {
  const color = formData.get('color')
  return color === '' ? null : COLORS.find((known) => known === color)
}

/** The main category chosen; '' makes a main one, and a form without the choice changes nothing. */
function readParent(formData: FormData): string | null | undefined {
  if (!formData.has('parentId')) return undefined
  return text(formData, 'parentId') || null
}

export async function createCategoryAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return withValues(await createCategory_(previous, formData), formData)
}

async function createCategory_(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser()
  const { t } = await actionWords()
  const kind = text(formData, 'kind')
  if (kind !== 'expense' && kind !== 'income') {
    return { status: 'error', message: t.forms.invalid }
  }
  const name = await readName(formData)
  if (typeof name !== 'string') return name
  try {
    await createCategory(getDb(), user.id, {
      kind,
      name,
      icon: readIcon(formData),
      color: readColor(formData),
      parentId: readParent(formData),
    })
  } catch (error) {
    return await formError(error, t.categories.duplicate)
  }
  refresh()
  return { status: 'ok' }
}

export async function editCategoryAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return withValues(await editCategory_(previous, formData), formData)
}

async function editCategory_(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser()
  const { t } = await actionWords()
  const name = await readName(formData)
  if (typeof name !== 'string') return name
  try {
    await updateCategory(getDb(), user.id, text(formData, 'id'), {
      name,
      icon: readIcon(formData),
      color: readColor(formData),
      parentId: readParent(formData),
    })
  } catch (error) {
    return await formError(error, t.categories.duplicate)
  }
  refresh()
  return { status: 'ok' }
}

export async function setCategoryArchivedAction(
  categoryId: string,
  archived: boolean,
): Promise<FormState> {
  const user = await requireUser()
  try {
    await updateCategory(getDb(), user.id, categoryId, { archived })
  } catch (error) {
    return await formError(error)
  }
  refresh()
  return { status: 'ok' }
}
