import { RadioGroup } from '@subfloor/react'
import type { CSSProperties } from 'react'
import {
  ACCOUNT_COLORS,
  ACCOUNT_ICONS,
  type AccountColor,
  type AccountIcon,
  type AccountLook,
} from '@/server/money/types.ts'
import { cs } from '../messages.ts'
import styles from './IconPicker.module.scss'
import { SpotIcon } from './SpotIcon.tsx'

type Props = {
  value: AccountLook
  onIconChange: (icon: AccountIcon) => void
  onColorChange: (color: AccountColor) => void
}

/** An account's icon and colour (R-27), as tiles; the icons show in the chosen colour. */
export function AccountLookPicker({
  value,
  onIconChange,
  onColorChange,
}: Props) {
  return (
    <>
      <RadioGroup<AccountIcon>
        look="tiles"
        label={cs.accounts.fields.icon}
        value={value.icon}
        onValueChange={onIconChange}
        options={ACCOUNT_ICONS.map((icon) => ({
          value: icon,
          label: cs.accounts.icons[icon],
          media: <SpotIcon name={icon} tint={value.color} />,
        }))}
        className={`${styles.picker} ${styles.compact}`}
      />
      <RadioGroup<AccountColor>
        look="tiles"
        label={cs.accounts.fields.color}
        value={value.color}
        onValueChange={onColorChange}
        options={ACCOUNT_COLORS.map((color) => ({
          value: color,
          label: cs.accounts.colors[color],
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
