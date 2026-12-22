'use server'

import { refresh } from 'next/cache'
import { createCategory, updateCategory } from '@/server/money/ledger.ts'
import { CATEGORY_ICONS, type CategoryIcon } from '@/server/money/types.ts'
import { cs } from '@/ui/messages.ts'
import { getDb } from '../../_lib/db.ts'
import {
  formError,
  text,
  withValues,
  type FormState,
} from '../../_lib/forms.ts'
import { requireUser } from '../../_lib/session.ts'

function readName(formData: FormData): string | FormState {
  const name = text(formData, 'name').trim()
  if (!name || name.length > 80) {
    return {
      status: 'error',
      message: cs.forms.invalid,
      fields: { name: cs.forms.nameRequired },
    }
  }
  return name
}

/** The chosen icon; anything else in the form means the default, or no change. */
function readIcon(formData: FormData): CategoryIcon | undefined {
  const icon = text(formData, 'icon')
  return CATEGORY_ICONS.find((known) => known === icon)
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
  const kind = text(formData, 'kind')
  if (kind !== 'expense' && kind !== 'income') {
    return { status: 'error', message: cs.forms.invalid }
  }
  const name = readName(formData)
  if (typeof name !== 'string') return name
  try {
    await createCategory(getDb(), user.id, {
      kind,
      name,
      icon: readIcon(formData),
      parentId: readParent(formData),
    })
  } catch (error) {
    return formError(error, cs.categories.duplicate)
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
  const name = readName(formData)
  if (typeof name !== 'string') return name
  try {
    await updateCategory(getDb(), user.id, text(formData, 'id'), {
      name,
      icon: readIcon(formData),
      parentId: readParent(formData),
    })
  } catch (error) {
    return formError(error, cs.categories.duplicate)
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
    return formError(error)
  }
  refresh()
  return { status: 'ok' }
}
