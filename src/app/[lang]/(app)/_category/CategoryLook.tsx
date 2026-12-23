import {
  type ColorName,
  ICON_COLORS,
  type IconName,
} from '@/server/money/types.ts'
import { ColorPicker, IconPicker, Switch } from '@/ui/kit/index.ts'
import { useWords } from '#words'

type Props = {
  icon: IconName
  /** Null while it follows its main category, or its icon as a main one (ADR 0019). */
  color: ColorName | null
  /** The main category it goes under; none for a main one. */
  main?: { name: string; color: ColorName }
  onIconChange: (icon: IconName) => void
  onColorChange: (color: ColorName | null) => void
}

/** A category's icon and colour. A subcategory can take its main category's colour, or its own. */
export function CategoryLook({
  icon,
  color,
  main,
  onIconChange,
  onColorChange,
}: Props) {
  const { t } = useWords()

  // The colour every icon would have; without one, each shows its own.
  const tint = color ?? main?.color
  return (
    <>
      <IconPicker value={icon} onValueChange={onIconChange} tint={tint} />
      {main && (
        <Switch
          // Out of the form: React resets that after its action, and this would lose the choice.
          form=""
          label={t.categories.mainColor(main.name)}
          hint={t.categories.mainColorHint}
          checked={color === null}
          onCheckedChange={(same) => onColorChange(same ? null : main.color)}
        />
      )}
      <ColorPicker
        value={tint ?? ICON_COLORS[icon]}
        onValueChange={onColorChange}
      />
    </>
  )
}
