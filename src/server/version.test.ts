import { expect, it } from 'vitest'
import { versionNumber } from './version.ts'

it.each([
  ['feat: a change (#150)', '0.1.150'],
  ['feat: a change (#150)\n\nCo-authored-by: someone (#9)', '0.1.150'],
  ['Revert "feat: a change (#150)" (#152)', '0.1.152'],
  ['docs: a direct commit', '0.1'],
  ['fix (#12) again', '0.1'],
  ['', '0.1'],
  [undefined, '0.1'],
])('numbers a build after its pull request: %j', (message, version) =>
  expect(versionNumber('0.1.0', message)).toBe(version),
)
