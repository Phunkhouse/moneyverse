import { execFileSync } from 'node:child_process'

/**
 * Runs the Turso CLI and returns what it printed. Throws an error with a message to show when it
 * fails or is logged out: then it prints that as normal output and exits with 0 (v1.0.34), so the
 * scripts took the sentence for a dump or an address.
 */
export function runTurso(args: string[], input?: string): string {
  let output: string
  try {
    output = execFileSync('turso', args, {
      encoding: 'utf8',
      input,
      maxBuffer: 512 * 1024 * 1024,
      stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    })
  } catch (error) {
    const { stderr, message } = error as { stderr?: string; message: string }
    throw new Error(stderr?.trim() || message)
  }
  // Only at the start: a dump may hold the same words.
  if (/^\s*You are not logged in/i.test(output))
    throw new Error(
      'The Turso CLI is logged out. Run `turso auth login`, then try again.',
    )
  return output
}
