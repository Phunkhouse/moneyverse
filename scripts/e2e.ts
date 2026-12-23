// Runs the end-to-end tests. Without arguments: one build, then the whole suite in parts at the
// same time, each with its own server, port, database and invented users (MON-86). With arguments:
// one `playwright test` with them, such as a file name or CI's `--shard=1/4`.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { E2E_ENV, E2E_PORT } from '../e2e/env.ts'

const PARTS = 4

/** Runs a command to its end and gives its exit code; with a label, on each line of its output. */
function run(
  command: string[],
  env: Record<string, string> = {},
  label?: string,
) {
  return new Promise<number>((resolve, reject) => {
    const child = spawn('pnpm', ['exec', ...command], {
      env: { ...process.env, ...env },
      stdio: label ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    })
    for (const stream of [child.stdout, child.stderr])
      if (stream)
        createInterface({ input: stream }).on('line', (line) =>
          console.log(`${label} ${line}`),
        )
    child.on('error', reject)
    child.on('close', (code) => resolve(code ?? 1))
  })
}

async function inParts() {
  const built = await run(['next', 'build'], E2E_ENV)
  if (built !== 0) return built
  const codes = await Promise.all(
    Array.from({ length: PARTS }, (_, i) =>
      run(
        ['playwright', 'test', `--shard=${i + 1}/${PARTS}`],
        { E2E_PART: String(i + 1), E2E_PORT: String(E2E_PORT + i) },
        `[${i + 1}/${PARTS}]`,
      ),
    ),
  )
  codes.forEach((code, i) =>
    console.log(`Part ${i + 1}/${PARTS}: ${code === 0 ? 'passed' : 'FAILED'}`),
  )
  return codes.every((code) => code === 0) ? 0 : 1
}

const args = process.argv.slice(2)
process.exitCode = args.length
  ? await run(['playwright', 'test', ...args])
  : await inParts()
