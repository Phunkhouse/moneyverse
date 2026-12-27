import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getDb } from '@/app/_lib/db.ts'
import { requireSession } from '@/app/_lib/session.ts'
import { listDevices, listPasskeys } from '@/server/auth/devices.ts'
import { todayInPrague } from '@/ui/format.ts'
import { getWords } from '@/ui/use-words.server.ts'
import { useWords } from '#words'
import { SettingScreen } from '../../_parts/SettingScreen.tsx'
import { Devices } from './Devices.tsx'
import { DevicesSkeleton } from './DevicesSkeleton.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.devices.title }
}

export default function DevicesPage() {
  const { t } = useWords()
  return (
    <SettingScreen title={t.devices.title} intro={t.devices.intro}>
      <Suspense fallback={<DevicesSkeleton />}>
        <OwnDevices />
      </Suspense>
    </SettingScreen>
  )
}

async function OwnDevices() {
  const { t, formatDate } = await getWords()
  const { user, sessionId } = await requireSession()
  const db = getDb()
  const [devices, passkeys] = await Promise.all([
    listDevices(db, user.id, sessionId),
    listPasskeys(db, user.id),
  ])
  return (
    <Devices
      devices={devices.map(({ id, current, name, lastUsedAt }) => ({
        id,
        current,
        name: name ?? t.devices.unknown,
        detail: current
          ? t.devices.thisDevice
          : t.devices.lastUsed(formatDate(todayInPrague(lastUsedAt))),
      }))}
      passkeys={passkeys.map(({ id, name, createdAt }) => ({
        id,
        name: name ?? t.devices.passkey,
        detail: createdAt
          ? t.devices.added(formatDate(todayInPrague(createdAt)))
          : undefined,
      }))}
    />
  )
}
