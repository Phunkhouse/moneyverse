/**
 * The app-wide toast. `undo` reverses the change and returns what to say next: in the same toast,
 * or as a problem that stays. Screens that close or disappear after saving (a banner, a sheet)
 * still get their Undo.
 */
export type Notice = {
  message: string
  /** Something failed: said as a problem, and it stays. */
  problem?: boolean
  undo?: () => Promise<{ message: string; problem?: boolean }>
}

export type Shown = Notice & { id: number }

/**
 * What the toast shows once an undo of toast `undoneId` returns. Success says so in the same
 * toast, or in a new one if that was closed meanwhile; a newer toast is left alone, as the screen
 * already shows the newer state. A failure is always a new toast that stays.
 */
export function afterUndo(
  current: Shown | null,
  undoneId: number,
  result: { message: string; problem?: boolean },
  nextId: number,
): Shown | null {
  if (result.problem)
    return { message: result.message, problem: true, id: nextId }
  if (current?.id === undoneId)
    return { ...current, message: result.message, undo: undefined }
  if (current) return current
  return { message: result.message, id: nextId }
}
