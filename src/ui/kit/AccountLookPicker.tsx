import { RadioGroup } from '@subfloor/react'
import type { CSSProperties, ReactNode } from 'react'
import {
  ACCOUNT_COLORS,
  type AccountColor,
  type IconName,
  type AccountLook,
} from '@/server/money/types.ts'
import { useWords } from '#words'
import styles from './IconPicker.module.scss'
import { IconPicker } from './IconPicker.tsx'

type Props = {
  value: AccountLook
  onIconChange: (icon: IconName) => void
  onColorChange: (color: AccountColor) => void
  /** Shown in place of the icons: an account's own picture (R-29) still goes with a colour. */
  picture?: ReactNode
}

/** An account's icon and colour (R-27), as tiles; the icons show in the chosen colour. */
export function AccountLookPicker({
  value,
  onIconChange,
  onColorChange,
  picture,
}: Props) {
  const { t } = useWords()

  return (
    <>
      {picture ?? (
        <IconPicker
          value={value.icon}
          onValueChange={onIconChange}
          tint={value.color}
        />
      )}
      <RadioGroup<AccountColor>
        look="tiles"
        label={t.accounts.fields.color}
        value={value.color}
        onValueChange={onColorChange}
        options={ACCOUNT_COLORS.map((color) => ({
          value: color,
          label: t.accounts.colors[color],
          media: (
            <span
              className={styles.swatch}
              style={{ '--tint': `var(--${color})` } as CSSProperties}
            />
          ),
        }))}
        className={`${styles.picker} ${styles.colors}`}
      />
    </>
  )
}
