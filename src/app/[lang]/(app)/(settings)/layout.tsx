import { SettingsFrame } from './_parts/SettingsFrame.tsx'
import { SettingsList } from './_parts/SettingsList.tsx'

/** Settings, Categories and Data: the list stays while what is beside it changes (MON-108). */
export default function SettingsLayout({ children }: LayoutProps<'/[lang]'>) {
  return <SettingsFrame list={<SettingsList />}>{children}</SettingsFrame>
}
