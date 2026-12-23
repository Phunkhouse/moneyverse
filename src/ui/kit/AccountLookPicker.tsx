import type { ReactNode } from 'react'
import type { AccountLook, ColorName, IconName } from '@/server/money/types.ts'
import { ColorPicker } from './ColorPicker.tsx'
import { IconPicker } from './IconPicker.tsx'

type Props = {
  value: AccountLook
  onIconChange: (icon: IconName) => void
  onColorChange: (color: ColorName) => void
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
  return (
    <>
      {picture ?? (
        <IconPicker
          value={value.icon}
          onValueChange={onIconChange}
          tint={value.color}
        />
      )}
      <ColorPicker value={value.color} onValueChange={onColorChange} />
    </>
  )
}
