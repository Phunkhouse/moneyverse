/** The code that matches an error's line in the server logs; browser errors have none. */
export function errorDigest(error: unknown): string | null {
  return error instanceof Error &&
    'digest' in error &&
    typeof error.digest === 'string'
    ? error.digest
    : null
}
