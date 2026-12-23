import { RadioGroup } from '@subfloor/react'
import type { CSSProperties } from 'react'
import { type ColorName, COLORS } from '@/server/money/types.ts'
import { useWords } from '#words'
import styles from './IconPicker.module.scss'

/** The colour of an account or a category (R-26, R-27), as plain circles. */
export function ColorPicker({
  value,
  onValueChange,
}: {
  value: ColorName
  onValueChange: (color: ColorName) => void
}) {
  const { t } = useWords()

  return (
    <RadioGroup<ColorName>
      look="tiles"
      label={t.color}
      value={value}
      onValueChange={onValueChange}
      options={COLORS.map((color) => ({
        value: color,
        label: t.colors[color],
        media: (
          <span
            className={styles.swatch}
            style={{ '--tint': `var(--${color})` } as CSSProperties}
          />
        ),
      }))}
      className={`${styles.picker} ${styles.colors}`}
    />
  )
}
