import { RadioGroup } from '@subfloor/react'
import { CATEGORY_ICONS, type CategoryIcon } from '@/server/money/types.ts'
import { cs } from '../messages.ts'
import styles from './IconPicker.module.scss'
import { SpotIcon } from './SpotIcon.tsx'

type Props = {
  value: CategoryIcon
  onValueChange: (icon: CategoryIcon) => void
}

const options = CATEGORY_ICONS.map((icon) => ({
  value: icon,
  label: cs.categories.icons[icon],
  media: <SpotIcon name={icon} />,
}))

/** A category's icon, chosen among tiles: Subfloor's RadioGroup with `look="tiles"` (ADR 0007). */
export function IconPicker({ value, onValueChange }: Props) {
  return (
    <RadioGroup<CategoryIcon>
      look="tiles"
      label={cs.categories.icon}
      value={value}
      onValueChange={onValueChange}
      options={options}
      className={styles.picker}
    />
  )
}
