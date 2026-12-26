import { execFile } from 'node:child_process'
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// The operator scripts against an invented `turso` that is the only one they can find, so the real
// CLI and its login are never used.
// Each test starts Node; a busy machine needs more than the default five seconds.
describe('the scripts that use the Turso CLI', { timeout: 30_000 }, () => {
  let dir: string
  let backups: string

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'moneyverse-turso-'))
    backups = path.join(dir, 'backups')
    await mkdir(path.join(dir, 'bin'))
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  async function run(cli: string, script: string, ...args: string[]) {
    const file = path.join(dir, 'bin/turso')
    await writeFile(file, `#!/bin/sh\necho "$@" >> "${dir}/calls"\n${cli}\n`)
    await chmod(file, 0o755)
    return new Promise<{ code: unknown; output: string }>((resolve) =>
      execFile(
        process.execPath,
        [`scripts/${script}`, ...args],
        {
          env: {
            NODE_ENV: 'test',
            PATH: path.join(dir, 'bin'),
            MONEYVERSE_BACKUP_DIR: backups,
          },
        },
        (error, stdout, stderr) =>
          resolve({ code: error?.code ?? 0, output: stdout + stderr }),
      ),
    )
  }

  // As v1.0.34 answers every command while logged out: normal output and exit code 0.
  const loggedOut =
    'echo "You are not logged in, please login with turso auth login before running other commands."'

  it.each([
    ['db-backup.ts', []],
    ['db-migrate.ts', ['--production']],
    ['db-restore-drill.ts', ['package.json']],
  ])(
    '%s stops at once when logged out, and says what to run',
    async (script, args) => {
      const { code, output } = await run(loggedOut, script, ...args)
      expect(code).toBe(2)
      expect(output).toContain('Run `turso auth login`')
      // It never went on to a second command, and saved nothing.
      const calls = await readFile(path.join(dir, 'calls'), 'utf8')
      expect(calls.trim().split('\n')).toHaveLength(1)
      await expect(readdir(backups)).rejects.toThrow('ENOENT')
    },
  )

  it('shows what the CLI says when it fails', async () => {
    const { code, output } = await run(
      'echo "invented failure" >&2; exit 1',
      'db-backup.ts',
    )
    expect(code).toBe(2)
    expect(output).toContain('invented failure')
    await expect(readdir(backups)).rejects.toThrow('ENOENT')
  })

  it('takes a dump that only mentions the message as a dump', async () => {
    const { output } = await run(
      `echo "CREATE TABLE note (text); INSERT INTO note VALUES ('You are not logged in');"`,
      'db-backup.ts',
    )
    expect(output).toContain('Missing tables after restore')
    expect(await readdir(backups)).toHaveLength(1)
  })
})
