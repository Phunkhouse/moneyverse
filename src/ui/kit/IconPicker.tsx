import { RadioGroup } from '@subfloor/react'
import { CATEGORY_ICONS, type CategoryIcon } from '@/server/money/types.ts'
import { useWords } from '#words'
import styles from './IconPicker.module.scss'
import { SpotIcon } from './SpotIcon.tsx'

type Props = {
  value: CategoryIcon
  onValueChange: (icon: CategoryIcon) => void
}

/** A category's icon, chosen among tiles: Subfloor's RadioGroup with `look="tiles"` (ADR 0007). */
export function IconPicker({ value, onValueChange }: Props) {
  const { t } = useWords()

  return (
    <RadioGroup<CategoryIcon>
      look="tiles"
      label={t.categories.icon}
      value={value}
      onValueChange={onValueChange}
      options={CATEGORY_ICONS.map((icon) => ({
        value: icon,
        label: t.categories.icons[icon],
        media: <SpotIcon name={icon} />,
      }))}
      className={styles.picker}
    />
  )
}
