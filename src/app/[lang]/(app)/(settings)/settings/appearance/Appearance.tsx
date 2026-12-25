import { useWords } from '#words'
import { AppearanceSetting } from '../../../_theme/AppearanceSetting.tsx'
import { SettingScreen } from '../../_parts/SettingScreen.tsx'

export function Appearance({ besideList }: { besideList?: boolean }) {
  const { t } = useWords()
  return (
    <SettingScreen
      title={t.theme.label}
      intro={t.theme.intro}
      besideList={besideList}
    >
      <AppearanceSetting />
    </SettingScreen>
  )
}
