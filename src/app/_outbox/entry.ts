import type { Currency } from '@/ui/format.ts'

/** What the quick add sheet holds. Amounts are the text typed; the server parses them. */
export type EntryPayload = {
  kind: 'expense' | 'income' | 'transfer'
  date: string
  accountId: string
  amount: string
  categoryId?: string | null
  toAccountId?: string | null
  toAmount?: string | null
  what?: string | null
  note?: string | null
}

/** How the entry looks in the waiting list, kept with it: its account may be gone by then. */
export type EntryLook = {
  /** For display only. */
  amountMinor: number
  currency: Currency
  category: string
  account: string
}

/** A new entry on this device that the server has not confirmed yet (ADR 0012). */
export type WaitingEntry = {
  /** Made on the device; the server records an id once. */
  id: string
  userId: string
  createdAt: number
  payload: EntryPayload
  look: EntryLook
  /** Goes up with every change, so an answer to an older version does not remove a newer one. */
  version: number
  /** A send was started, so the server may have it even without an answer. */
  tried: boolean
  /** Changed after a try: the server is to keep this version. */
  revised: boolean
  /** Deleted after a try: the server is to forget it. */
  withdrawn: boolean
  /** Why the server refused it. It waits for a change or deletion, and is not sent again. */
  problem: string | null
}

/** What a device sends to `/api/entries`. */
export type EntryMessage = {
  id: string
  /** Whose entry it is; the server checks it against the session. */
  userId: string
} & (
  | { action: 'save'; revised: boolean; payload: EntryPayload }
  | { action: 'withdraw' }
)

/** The answer that lets the device forget an entry, or tells it why it was refused. */
export type EntryAnswer =
  { status: 'ok' } | { status: 'refused'; message: string }

export function newEntry(
  from: Pick<WaitingEntry, 'id' | 'userId' | 'payload' | 'look'>,
  now: number,
): WaitingEntry {
  return {
    ...from,
    createdAt: now,
    version: 1,
    tried: false,
    revised: false,
    withdrawn: false,
    problem: null,
  }
}

export function changed(
  entry: WaitingEntry,
  payload: EntryPayload,
  look: EntryLook,
): WaitingEntry {
  return {
    ...entry,
    payload,
    look,
    version: entry.version + 1,
    revised: entry.revised || entry.tried,
    problem: null,
  }
}

/** Null when it can simply go: it was never sent. */
export function withdrawn(entry: WaitingEntry): WaitingEntry | null {
  if (!entry.tried) return null
  return {
    ...entry,
    version: entry.version + 1,
    withdrawn: true,
    problem: null,
  }
}

/** The deletion of `entry` undone: newer than the deletion, and the version the server keeps. */
export function restored(entry: WaitingEntry): WaitingEntry {
  return {
    ...entry,
    version: entry.version + 2,
    revised: true,
    withdrawn: false,
  }
}

/** What stays on the device after the server's answer to version `sent`; null: nothing. */
export function afterAnswer(
  entry: WaitingEntry,
  sent: number,
  answer: EntryAnswer,
): WaitingEntry | null {
  // Changed or deleted while it was on its way: that is still to be sent.
  if (entry.version !== sent) return entry
  if (answer.status === 'ok' || entry.withdrawn) return null
  return { ...entry, problem: answer.message }
}

export function messageOf(entry: WaitingEntry): EntryMessage {
  const { id, userId } = entry
  return entry.withdrawn
    ? { id, userId, action: 'withdraw' }
    : {
        id,
        userId,
        action: 'save',
        revised: entry.revised,
        payload: entry.payload,
      }
}

/** The next entry to send: oldest first, without the refused and those already tried this time. */
export function nextToSend(
  entries: WaitingEntry[],
  userId: string,
  done: ReadonlySet<string>,
): WaitingEntry | null {
  return (
    entries
      .filter(
        (e) =>
          e.userId === userId &&
          e.problem === null &&
          !done.has(`${e.id} ${e.version}`),
      )
      .sort((a, b) => a.createdAt - b.createdAt)[0] ?? null
  )
}
