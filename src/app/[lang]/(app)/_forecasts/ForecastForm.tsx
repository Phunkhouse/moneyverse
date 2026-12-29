'use client'

import { useRef, useState, useTransition } from 'react'
import { useFocusInvalid } from '@/app/_lib/focus-invalid.ts'
import type { FormState } from '@/app/_lib/forms.ts'
import type { ForecastView } from '@/app/_lib/money.ts'
import type { ForecastBefore } from '@/server/money/forecasts.ts'
import {
  MAX_COMPARED_WITH,
  MAX_COST_MINOR,
  MAX_FORECAST_MONTHS,
  MAX_FORECAST_NAME,
} from '@/server/money/limits.ts'
import { todayInPrague } from '@/ui/format.ts'
import {
  AmountField,
  Banner,
  Button,
  CountField,
  DateField,
  Note,
  Select,
  Switch,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { deleteForecastAction, saveForecastAction } from './actions.ts'
import type { ForecastsData } from './Forecasts.tsx'
import styles from './forecasts.module.scss'

/** Sets up or changes a forecast (R-36, ADR 0024). */
export function ForecastForm({
  choices,
  edit,
  onDone,
}: {
  choices: ForecastsData['choices']
  edit?: ForecastView
  onDone: (id: string, message: string, undo: ForecastBefore | null) => void
}) {
  const { t } = useWords()

  const [id] = useState(() => edit?.id ?? crypto.randomUUID())
  const saved = edit?.saved
  const [name, setName] = useState(edit?.name ?? '')
  const [categoryId, setCategoryId] = useState(saved?.categoryId ?? '')
  const [comparedWith, setComparedWith] = useState(edit?.comparedWith ?? '')
  const [cost, setCost] = useState<number | null>(
    saved ? saved.costMinor / 100 : null,
  )
  const [startsOn, setStartsOn] = useState(
    () => saved?.startsOn ?? todayInPrague(),
  )
  const [months, setMonths] = useState<number | null>(saved?.months ?? 12)
  const [repeats, setRepeats] = useState(saved?.repeats ?? true)
  const [state, setState] = useState<FormState>({ status: 'idle' })
  const [pending, startTransition] = useTransition()
  const form = useRef<HTMLFormElement>(null)
  useFocusInvalid(form, state)
  const errors = (state.status === 'error' && state.fields) || {}

  const hasPast = !!edit && edit.past.length > 0
  // Only the cost is kept for each round (ADR 0024).
  const recalculates =
    hasPast &&
    (categoryId !== edit.saved.categoryId ||
      startsOn !== edit.saved.startsOn ||
      months !== edit.saved.months)

  function run(action: 'save' | 'delete') {
    setState({ status: 'idle' })
    startTransition(async () => {
      const result =
        action === 'delete'
          ? await deleteForecastAction(id)
          : await saveForecastAction({
              id,
              name,
              categoryId,
              comparedWith,
              // As plain text: the server parses and checks it into minor units.
              cost: String(cost ?? ''),
              startsOn,
              // Rounded as the field does when it is left, for Enter pressed inside it.
              months: Math.round(months ?? 0),
              repeats,
            })
      if (result.status === 'error') return setState(result)
      onDone(
        id,
        action === 'delete'
          ? t.forecasts.deleted
          : result.undo
            ? t.forecasts.saved
            : t.forecasts.same,
        result.undo,
      )
    })
  }

  return (
    <form
      ref={form}
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        run('save')
      }}
    >
      <TextField
        label={t.forecasts.name}
        placeholder={t.forecasts.namePlaceholder}
        value={name}
        onValueChange={setName}
        maxLength={MAX_FORECAST_NAME}
        autoComplete="off"
        error={errors.name}
        data-autofocus=""
      />
      <Select
        label={t.forecasts.follow}
        hint={t.forecasts.followHint}
        value={categoryId}
        onValueChange={setCategoryId}
        options={[
          { value: '', label: t.forecasts.choose },
          // An archived one only where it already is: elsewhere it could not be chosen.
          ...choices
            .filter((c) => !c.archived || c.id === saved?.categoryId)
            .map((c) => ({ value: c.id, label: c.fullName })),
        ]}
        error={errors.categoryId}
      />
      <TextField
        label={t.forecasts.comparedWith}
        placeholder={t.forecasts.comparedWithPlaceholder}
        value={comparedWith}
        onValueChange={setComparedWith}
        maxLength={MAX_COMPARED_WITH}
        autoComplete="off"
        error={errors.comparedWith}
      />
      <AmountField
        label={t.forecasts.cost}
        hint={hasPast ? t.forecasts.costHint : undefined}
        value={cost}
        onValueChange={setCost}
        min={0.01}
        max={MAX_COST_MINOR / 100}
        autoComplete="off"
        error={errors.cost}
      />
      <DateField
        label={t.forecasts.start}
        hint={t.forecasts.startHint}
        value={startsOn}
        onValueChange={setStartsOn}
        error={errors.startsOn}
      />
      <CountField
        label={t.forecasts.months}
        value={months}
        onValueChange={setMonths}
        min={1}
        max={MAX_FORECAST_MONTHS}
        autoComplete="off"
        error={errors.months}
      />
      <Switch
        label={t.forecasts.repeats}
        checked={repeats}
        onCheckedChange={setRepeats}
      />
      {edit && (
        <Button
          variant="danger"
          block
          onClick={() => run('delete')}
          disabled={pending}
        >
          {t.forecasts.delete}
        </Button>
      )}
      <div className={styles.save}>
        <div role="status">
          {recalculates && <Note>{t.forecasts.recalculates}</Note>}
        </div>
        {state.status === 'error' && !state.fields && (
          <Banner tone="problem">{state.message}</Banner>
        )}
        <Button type="submit" block busy={pending}>
          {t.forecasts.save}
        </Button>
      </div>
    </form>
  )
}
