'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import type { FormState } from '@/app/_lib/forms.ts'
import { useFocusInvalid } from '@/app/_lib/focus-invalid.ts'
import {
  ACCOUNT_TYPES,
  VALUE_TRACKED,
  canBeEveryday,
  defaultAccountLook,
  everydayByType,
  type AccountLook,
  type AccountType,
  type Currency,
} from '@/server/money/types.ts'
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
  Switch,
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

const idle: FormState = { status: 'idle' }

type Props = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>
  /** Editing an existing account: its currency is fixed. */
  account?: {
    id: string
    name: string
    type: AccountType
    currency: Currency
    opening: string
    openedOn: string
    /** The hash of its own picture. */
    picture: string | null
    /** The website that came from. */
    pictureWebsite: string | null
    /** Chosen to count in the everyday balance or not; null follows the type. */
    everyday: boolean | null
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
  const { t, formatMoney } = useWords()

  const [state, formAction, pending] = useActionState(action, idle)
  const [type, setType] = useState<AccountType>(account?.type ?? 'checking')
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'CZK')
  // Each follows the type and currency until one is chosen.
  const [chosen, setChosen] = useState<Partial<AccountLook>>(
    account ? { icon: account.icon, color: account.color } : {},
  )
  const look = { ...defaultAccountLook(type, currency), ...chosen }
  const [everydayChoice, setEveryday] = useState(account?.everyday ?? null)
  const everyday = everydayChoice ?? everydayByType(type)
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
  const values = 'values' in state ? state.values : undefined
  const form = useRef<HTMLFormElement>(null)
  /** The opening amount after its sign was turned, until the next answer from the server. */
  const [turned, setTurned] = useState<{
    after: FormState
    to: AccountType
    value: number | null
  } | null>(null)
  const opening =
    turned?.after === state
      ? turned.value
      : amountFromText(values?.opening ?? account?.opening)
  // The question is about the type it was asked for.
  const question =
    state.status === 'confirm' && values?.type === type ? state : null

  /** A card's form shows a debt as a positive number, so the same money changes its sign there. */
  function chooseType(next: AccountType) {
    if (account && (next === 'credit_card') !== (type === 'credit_card')) {
      const input = form.current?.elements.namedItem('opening')
      const shown =
        input instanceof HTMLInputElement ? amountFromText(input.value) : null
      setTurned({ after: state, to: next, value: shown ? -shown : shown })
    }
    setType(next)
  }

  useEffect(() => {
    if (state.status === 'ok') onDone?.()
  }, [state, onDone])
  useFocusInvalid(form, state)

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
      ref={form}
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
      {/* React resets the form after a failed save, and a select on screen would go back to its
          first option. The key puts in a new one whose default is what was sent. */}
      <div className={account ? undefined : styles.pair}>
        <Select
          key={`type-${values?.type}`}
          label={t.accounts.fields.type}
          name="type"
          defaultValue={values?.type ?? account?.type ?? 'checking'}
          onValueChange={(value) => chooseType(value as AccountType)}
          options={ACCOUNT_TYPES.map((value) => ({
            value,
            label: t.accounts.types[value],
          }))}
        />
        {!account && (
          <Select
            key={`currency-${values?.currency}`}
            label={t.accounts.fields.currency}
            name="currency"
            defaultValue={values?.currency ?? 'CZK'}
            onValueChange={(value) => setCurrency(value as Currency)}
            options={[
              { value: 'CZK', label: 'CZK' },
              { value: 'EUR', label: 'EUR' },
              { value: 'USD', label: 'USD' },
            ]}
          />
        )}
      </div>
      {account && (
        <Note>
          {VALUE_TRACKED.has(type) === VALUE_TRACKED.has(account.type)
            ? t.accounts.fields.currencyFixed(account.currency)
            : VALUE_TRACKED.has(type)
              ? t.accounts.changeType.toValues
              : t.accounts.changeType.toTransactions}
        </Note>
      )}
      {type === 'private_debt' && (
        <Note>{t.accounts.fields.privateDebtHint}</Note>
      )}
      <div className={styles.pair}>
        <AmountField
          key={turned?.after === state ? `turned-${turned.to}` : undefined}
          label={openingLabel}
          name="opening"
          defaultValue={opening}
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
      {canBeEveryday(type) && (
        <>
          <input
            type="hidden"
            name="everyday"
            value={everyday ? 'yes' : 'no'}
          />
          <Switch
            // Out of the form: React resets that after its action, and this would lose the choice.
            form=""
            label={t.accounts.fields.everyday}
            hint={t.accounts.fields.everydayHint}
            checked={everyday}
            onCheckedChange={setEveryday}
          />
        </>
      )}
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
              color={look.color}
              error={fields?.picture}
            />
          ) : from === 'file' ? (
            <PicturePicker
              value={picture}
              onChange={setPicture}
              others={otherPictures}
              color={look.color}
              error={fields?.picture}
            />
          ) : undefined
        }
        onIconChange={(icon) => setChosen((c) => ({ ...c, icon }))}
        onColorChange={(color) => setChosen((c) => ({ ...c, color }))}
      />
      <div className={styles.foot}>
        {state.status === 'error' && !fields && (
          <Banner tone="problem">{state.message}</Banner>
        )}
        {question && (
          <>
            <input type="hidden" name="confirmed" value={question.token} />
            <Banner tone="attention" alert>
              {t.accounts.changeType.question(
                formatMoney(question.before, currency),
                formatMoney(question.after, currency),
              )}
            </Banner>
          </>
        )}
        <Button type="submit" block busy={pending}>
          {question ? t.accounts.changeType.confirm : t.common.save}
        </Button>
        {question && (
          <Button type="button" variant="ghost" block onClick={onDone}>
            {t.common.cancel}
          </Button>
        )}
      </div>
    </form>
  )
}
