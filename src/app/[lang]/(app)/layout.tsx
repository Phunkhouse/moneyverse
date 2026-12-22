import { AppShell } from './_shell/AppShell.tsx'

export default function AppLayout({ children }: LayoutProps<'/[lang]'>) {
  return <AppShell>{children}</AppShell>
}
