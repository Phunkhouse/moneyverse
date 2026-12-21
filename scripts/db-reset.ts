// Rebuilds the local database from the migrations and the development seed (seeds/README.md).
//
//   pnpm db:reset                 always
//   pnpm db:reset --no-rates      without exchange rates, to see the "missing rate" notes
//   node scripts/db-reset.ts --if-changed   what `pnpm dev` runs: only when the migrations or the
//                                           seed changed since the last reset, or nothing is there
//
// Local files in .data/ only. The new database is built beside the old one and swapped in when it
// is complete. The old one is kept: as dev.previous.db, or under a dated name when it did not come
// from the seed.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import path from 'node:path'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { seedDevelopment } from '../seeds/development.ts'
import { createDb } from '../src/server/db/client.ts'
import { resetTarget } from '../src/server/db/target.ts'
import { todayInPrague } from '../src/server/money/calendar.ts'

const ifChanged = process.argv.includes('--if-changed')
const rates = !process.argv.includes('--no-rates')

let file: string
try {
  file = resetTarget(process.env)
} catch (error) {
  console.error(`✗ ${(error as Error).message}`)
  if (ifChanged)
    console.error(
      '✗ The development server was not started. Set DATABASE_URL=file:.data/dev.db in .env.local.',
    )
  process.exit(2)
}
const base = file.replace(/\.db$/, '')
const stampFile = `${base}.seed.json`

type Stamp = { hash: string; seededOn: string }

async function sourcesHash(): Promise<string> {
  const hash = createHash('sha256')
  for (const [dir, pattern] of [
    ['drizzle', /\.sql$/],
    ['seeds', /(?<!\.test)\.ts$/],
  ] as const) {
    for (const name of (await readdir(dir))
      .filter((n) => pattern.test(n))
      .sort())
      hash.update(name).update(await readFile(path.join(dir, name)))
  }
  return hash.digest('hex')
}

async function readStamp(): Promise<Stamp | null> {
  try {
    return JSON.parse(await readFile(stampFile, 'utf8')) as Stamp
  } catch {
    return null
  }
}

const hash = await sourcesHash()
const stamp = await readStamp()
if (ifChanged && existsSync(file) && stamp?.hash === hash) {
  if (stamp.seededOn !== todayInPrague())
    console.log(
      `Local data seeded on ${stamp.seededOn}; \`pnpm db:reset\` moves its dates to today.`,
    )
  process.exit(0)
}

const started = performance.now()
const building = `${base}.next.db`
await mkdir(path.dirname(file), { recursive: true })
await removeDatabase(building)
const db = createDb(`file:${building}`)
await migrate(db, { migrationsFolder: 'drizzle' })
await seedDevelopment(db, { rates })
db.$client.close()

if (existsSync(file)) {
  const kept = stamp
    ? `${base}.previous.db`
    : `${base}.before-seed-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.db`
  await removeDatabase(kept)
  await moveDatabase(file, kept)
  console.log(`Kept the old local database as ${kept}`)
}
await moveDatabase(building, file)
await writeFile(
  stampFile,
  JSON.stringify({ hash, seededOn: todayInPrague() } satisfies Stamp),
)
console.log(
  `✓ Seeded ${file} in ${((performance.now() - started) / 1000).toFixed(1)} s. ` +
    'Sign in at http://localhost:3000/prihlaseni/ukazka (restart `pnpm dev` if it is running).',
)

async function removeDatabase(name: string) {
  for (const suffix of ['', '-wal', '-shm'])
    await rm(name + suffix, { force: true })
}

async function moveDatabase(from: string, to: string) {
  for (const suffix of ['-wal', '-shm', ''])
    if (existsSync(from + suffix)) await rename(from + suffix, to + suffix)
}
