'use client'

import { Switch } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useReloadingChoice } from '../_language/useReloadingChoice.ts'
import { setNumbersHiddenAction } from './actions.ts'

/** Dots instead of every amount and percentage, for showing the app to someone (MON-145). */
export function HideNumbers({ className }: { className?: string }) {
  const { t, hidden } = useWords()
  const { value, onValueChange, disabled } = useReloadingChoice<boolean>(
    hidden,
    setNumbersHiddenAction,
  )
  return (
    <Switch
      label={t.settings.hideNumbers}
      fieldClassName={className}
      checked={value}
      disabled={disabled}
      onCheckedChange={onValueChange}
    />
  )
}
