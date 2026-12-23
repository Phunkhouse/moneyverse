'use client'

import { useActionState, useEffect, useState } from 'react'
import type { FormState } from '@/app/_lib/forms.ts'
import { defaultAccountLook, type AccountLook } from '@/server/money/types.ts'
import {
  AccountLookPicker,
  AmountField,
  amountFromText,
  settleAmounts,
  Banner,
  Button,
  DateField,
  Note,
  pictureUrl,
  Segmented,
  Select,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './accounts.module.scss'
import {
  PicturePicker,
  type OtherPicture,
  type PictureChoice,
} from './PicturePicker.tsx'
import { WebsitePicture } from './WebsitePicture.tsx'

const TYPES = [
  'checking',
  'credit_card',
  'savings',
  'brokerage',
  'crypto',
  'managed_fund',
  'retirement',
] as const
type AccountType = (typeof TYPES)[number]
const VALUE_TRACKED = new Set<AccountType>([
  'brokerage',
  'crypto',
  'managed_fund',
  'retirement',
])

const idle: FormState = { status: 'idle' }

type Props = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>
  /** Editing an existing account: type and currency are fixed. */
  account?: {
    id: string
    name: string
    type: AccountType
    currency: string
    opening: string
    openedOn: string
    /** The hash of its own picture. */
    picture: string | null
    /** The website that came from. */
    pictureWebsite: string | null
  } & AccountLook
  /** Pictures of the user's other accounts, to use again. */
  otherPictures: OtherPicture[]
  today: string
  onDone?: () => void
}

/** Create or edit an account. Amounts are typed in the language's form and parsed on the server. */
export function AccountForm({
  action,
  account,
  otherPictures,
  today,
  onDone,
}: Props) {
  const { t } = useWords()

  const [state, formAction, pending] = useActionState(action, idle)
  const [type, setType] = useState<AccountType>(account?.type ?? 'checking')
  const [currency, setCurrency] = useState(account?.currency ?? 'CZK')
  // Each follows the type and currency until one is chosen.
  const [chosen, setChosen] = useState<Partial<AccountLook>>(
    account ? { icon: account.icon, color: account.color } : {},
  )
  const look = { ...defaultAccountLook(type, currency), ...chosen }
  // An own picture stays at hand while the set is looked at; only what shows is sent.
  const [from, setFrom] = useState<'set' | 'website' | 'file'>(
    !account?.picture ? 'set' : account.pictureWebsite ? 'website' : 'file',
  )
  const [picture, setPicture] = useState<PictureChoice | null>(
    account?.picture
      ? {
          field: 'keep',
          src: pictureUrl(account.id, account.picture),
          website: account.pictureWebsite ?? undefined,
        }
      : null,
  )
  const fields = state.status === 'error' ? state.fields : undefined
  const values = state.status === 'error' ? state.values : undefined

  useEffect(() => {
    if (state.status === 'ok') onDone?.()
  }, [state, onDone])

  const openingLabel =
    type === 'credit_card'
      ? t.accounts.fields.openingDebt
      : VALUE_TRACKED.has(type)
        ? t.accounts.fields.openingValue
        : t.accounts.fields.opening
  const openingHint =
    type === 'credit_card'
      ? t.accounts.fields.openingDebtHint
      : VALUE_TRACKED.has(type)
        ? t.accounts.fields.openingValueHint
        : t.accounts.fields.openingHint

  return (
    <form
      action={formAction}
      onSubmit={settleAmounts}
      className={styles.form}
      noValidate
    >
      {account && <input type="hidden" name="id" value={account.id} />}
      <TextField
        label={t.accounts.fields.name}
        name="name"
        data-autofocus
        defaultValue={values?.name ?? account?.name}
        placeholder={t.accounts.fields.namePlaceholder}
        maxLength={80}
        required
        autoComplete="off"
        error={fields?.name}
      />
      {account ? (
        <Note>
          {t.accounts.types[account.type]} · {account.currency}.{' '}
          {t.accounts.fields.fixedAfterCreate}
        </Note>
      ) : (
        // React resets the form after a failed save, and a select on screen would go back to its first
        // option. The key puts in a new one whose default is what was sent.
        <div className={styles.pair}>
          <Select
            key={`type-${values?.type}`}
            label={t.accounts.fields.type}
            name="type"
            defaultValue={values?.type ?? 'checking'}
            onValueChange={(value) => setType(value as AccountType)}
            options={TYPES.map((value) => ({
              value,
              label: t.accounts.types[value],
            }))}
          />
          <Select
            key={`currency-${values?.currency}`}
            label={t.accounts.fields.currency}
            name="currency"
            defaultValue={values?.currency ?? 'CZK'}
            onValueChange={setCurrency}
            options={[
              { value: 'CZK', label: 'CZK' },
              { value: 'EUR', label: 'EUR' },
              { value: 'USD', label: 'USD' },
            ]}
          />
        </div>
      )}
      <div className={styles.pair}>
        <AmountField
          label={openingLabel}
          name="opening"
          defaultValue={amountFromText(values?.opening ?? account?.opening)}
          placeholder="0"
          autoComplete="off"
          error={fields?.opening}
        />
        <DateField
          label={t.accounts.fields.openedOn}
          name="openedOn"
          defaultValue={values?.openedOn ?? account?.openedOn ?? today}
          required
          error={fields?.openedOn}
        />
      </div>
      <Note>{openingHint}</Note>
      <input type="hidden" name="icon" value={look.icon} />
      <input type="hidden" name="color" value={look.color} />
      <input
        type="hidden"
        name="picture"
        value={(from !== 'set' && picture?.field) || ''}
      />
      <input
        type="hidden"
        name="pictureWebsite"
        value={picture?.website ?? ''}
      />
      <Segmented
        label={t.accounts.fields.iconFrom}
        value={from}
        onChange={setFrom}
        options={[
          { value: 'set', label: t.accounts.fields.iconSet },
          { value: 'website', label: t.accounts.fields.iconWebsite },
          { value: 'file', label: t.accounts.fields.ownPicture },
        ]}
      />
      <AccountLookPicker
        value={look}
        picture={
          from === 'website' ? (
            <WebsitePicture
              value={picture}
              onChange={setPicture}
              error={fields?.picture}
            />
          ) : from === 'file' ? (
            <PicturePicker
              value={picture}
              onChange={setPicture}
              others={otherPictures}
              error={fields?.picture}
            />
          ) : undefined
        }
        onIconChange={(icon) => setChosen((c) => ({ ...c, icon }))}
        onColorChange={(color) => setChosen((c) => ({ ...c, color }))}
      />
      {state.status === 'error' && !fields && (
        <Banner tone="problem">{state.message}</Banner>
      )}
      <Button type="submit" block busy={pending}>
        {t.common.save}
      </Button>
    </form>
  )
}
