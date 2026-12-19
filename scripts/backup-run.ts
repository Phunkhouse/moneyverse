// The daily cloud backup (ADR 0006), run on the Raspberry Pi by a systemd timer
// (ops/pi/moneyverse-backup.timer). It only needs Node: no packages, no repository checkout.
//
//   node scripts/backup-run.ts            fetch, encrypt and upload to R2
//   node scripts/backup-run.ts --to-dir D write the encrypted file to folder D instead (trial run)
//
// Settings come from the environment (on the Pi: /etc/moneyverse-backup/env, mode 600):
//   TURSO_DATABASE_URL, TURSO_READ_TOKEN   the database's HTTPS URL and a read-only token
//   BACKUP_PUBLIC_KEY_FILE                 the owner's public key (backup-public-key.jwk)
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET   (not needed with --to-dir)
//   HEALTHCHECK_URL                        optional: pinged on start, success and failure
// It never prints a setting's value.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { r2Bucket } from '../src/server/backup/r2.ts'
import { runBackup, type BucketLike } from '../src/server/backup/run.ts'

const { values } = parseArgs({ options: { 'to-dir': { type: 'string' } } })
const toDir = values['to-dir']

function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

/** A web address setting. The error names the setting, never its value (2026-12-19: a CLI message
 * written into the settings file only showed as "Invalid URL"). */
function urlSetting(name: string): string {
  const value = setting(name)
  let protocol = ''
  try {
    protocol = new URL(value).protocol
  } catch {
    // reported below
  }
  if (protocol !== 'https:' && protocol !== 'http:')
    throw new Error(`${name} is not a web address; check the settings file`)
  return value
}

function accountIdSetting(name: string): string {
  const value = setting(name)
  if (!/^[0-9a-f]{32}$/.test(value))
    throw new Error(
      `${name} must be the 32-character account ID, without https:// or the domain`,
    )
  return value
}

const healthcheck = process.env.HEALTHCHECK_URL
async function ping(suffix: '/start' | '' | '/fail', body?: string) {
  if (!healthcheck) return
  // A monitoring outage must not fail the backup: report it and go on.
  await fetch(healthcheck + suffix, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(10_000),
  }).catch((error: unknown) =>
    console.warn(`Healthcheck ping failed: ${String(error)}`),
  )
}

function folderBucket(dir: string): BucketLike {
  return {
    async put(key, value) {
      await mkdir(dir, { recursive: true })
      await writeFile(path.join(dir, key), value, { mode: 0o600 })
    },
  }
}

await ping('/start')
try {
  const bucket = toDir
    ? folderBucket(toDir)
    : r2Bucket({
        accountId: accountIdSetting('R2_ACCOUNT_ID'),
        accessKeyId: setting('R2_ACCESS_KEY_ID'),
        secretAccessKey: setting('R2_SECRET_ACCESS_KEY'),
        bucket: process.env.R2_BUCKET || 'moneyverse-backups',
        fetch,
      })
  const { key, bytes } = await runBackup({
    databaseUrl: urlSetting('TURSO_DATABASE_URL'),
    token: setting('TURSO_READ_TOKEN'),
    publicKey: await readFile(setting('BACKUP_PUBLIC_KEY_FILE'), 'utf8'),
    bucket,
    fetch,
    now: new Date(),
  })
  const where = toDir ? path.join(toDir, key) : `R2 ${key}`
  console.log(`Stored ${where} (${bytes} bytes, encrypted).`)
  await ping('', `Stored ${key} (${bytes} bytes)`)
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Backup failed: ${message}`)
  await ping('/fail', message)
  process.exitCode = 1
}
