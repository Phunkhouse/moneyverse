import {
  afterAnswer,
  changed,
  messageOf,
  newEntry,
  restored,
  nextToSend,
  withdrawn,
  type EntryAnswer,
  type EntryLook,
  type EntryPayload,
  type WaitingEntry,
} from './entry.ts'
import {
  addEntry,
  allEntries,
  changeEntry,
  clearEntries,
  clearForm,
} from './store.ts'

// The queue of new entries on this device (R-5, ADR 0012): stored first, then sent, and removed
// only when the server has confirmed them. One per page, outside React, so it keeps sending while
// screens and sheets come and go.

/** How long a save waits for the server before it counts as waiting on the device. */
const ANSWER_WAIT = 5_000
/** When a request is given up. The entry stays and is sent again; the server records it once. */
const GIVE_UP = 30_000
/** Between tries when sending failed though the device thinks it is connected. */
const RETRY = 30_000

/** Why entries wait: no connection, no valid session, or a server that fails or is slow. */
type Trouble = 'offline' | 'signed-out' | 'server' | null

export type OutboxState = {
  /** The user's entries to show, oldest first. */
  entries: WaitingEntry[]
  trouble: Trouble
}

const EMPTY: OutboxState = { entries: [], trouble: null }
let state = EMPTY
let userId: string | null = null
let onSent: () => void = () => {}
let queue: Promise<void> = Promise.resolve()
let retry: ReturnType<typeof setTimeout> | undefined
let channel: BroadcastChannel | null = null
const listeners = new Set<() => void>()

export const getState = () => state
export const getServerState = () => EMPTY
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

function set(next: Partial<OutboxState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

async function reload() {
  try {
    const entries = (await allEntries())
      .filter((e) => e.userId === userId && !e.withdrawn)
      .sort((a, b) => a.createdAt - b.createdAt)
    set({ entries })
  } catch {
    // No storage here (some private windows): entries are then sent directly.
    set({ entries: [] })
  }
}

/** Shows the change here and in the app's other tabs. */
async function changedHere() {
  await reload()
  channel?.postMessage(null)
}

/** Starts the queue for the signed-in user; `sent` runs after entries were recorded. */
export function start(user: string, sent: () => void): () => void {
  userId = user
  onSent = sent
  set(EMPTY)
  const wake = () => {
    if (document.visibilityState === 'visible') void send()
  }
  const lost = () => set({ trouble: 'offline' })
  const back = () => {
    if (state.trouble === 'offline') set({ trouble: null })
    void send()
  }
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('moneyverse-entries')
    channel.onmessage = () => void reload()
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('offline', lost)
  window.addEventListener('online', back)
  if (!navigator.onLine) lost()
  void reload().then(send)
  return () => {
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('offline', lost)
    window.removeEventListener('online', back)
    clearTimeout(retry)
    channel?.close()
    channel = null
  }
}

/** Sends what waits, after any sending already under way, so an entry just added is included. */
function send(): Promise<void> {
  queue = queue.then(sendAll, sendAll)
  return queue
}

async function sendAll() {
  clearTimeout(retry)
  const user = userId
  if (!user || !navigator.onLine) return
  // One tab at a time.
  const work = () => sendInTurn(user)
  const sent = navigator.locks
    ? await navigator.locks.request('moneyverse-entries', work)
    : await work()
  if (sent) onSent()
}

/** Returns whether the server recorded anything. */
async function sendInTurn(user: string): Promise<boolean> {
  const done = new Set<string>()
  let sent = false
  let failed = false
  try {
    for (;;) {
      const entry = nextToSend(await allEntries(), user, done)
      if (!entry) {
        // Nothing left that could tell whether the connection is back.
        // It may have dropped since this check began.
        if (done.size === 0 && state.trouble && navigator.onLine)
          set({ trouble: null })
        break
      }
      done.add(`${entry.id} ${entry.version}`)
      // Marked before it leaves: from here the server may have it, even without an answer.
      await changeEntry(entry.id, (e) => ({ ...e, tried: true }))
      const answer = await post(entry)
      if (answer === 'offline' || answer === 'signed-out') {
        set({ trouble: answer })
        if (answer === 'offline') failed = true
        break
      }
      if (answer === 'later') {
        set({ trouble: 'server' })
        failed = true
        continue
      }
      await changeEntry(entry.id, (e) => afterAnswer(e, entry.version, answer))
      if (answer.status === 'ok') sent = true
      if (state.trouble) set({ trouble: null })
      await changedHere()
    }
  } catch (error) {
    // The device's storage failed; the entries in it are tried again later.
    console.error('Waiting entries could not be read:', error)
    failed = true
  }
  if (failed) retry = setTimeout(() => void send(), RETRY)
  return sent
}

type Outcome = EntryAnswer | 'offline' | 'signed-out' | 'later'

async function post(entry: WaitingEntry): Promise<Outcome> {
  let response: Response
  try {
    response = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(messageOf(entry)),
      // A redirect or a page is a network's own sign-in, not our server.
      redirect: 'error',
      signal: AbortSignal.timeout(GIVE_UP),
    })
  } catch {
    return 'offline'
  }
  if (response.status === 401 || response.status === 403) return 'signed-out'
  if (response.status !== 200 && response.status !== 422) return 'later'
  try {
    const answer = (await response.json()) as EntryAnswer
    return answer.status === 'ok' || answer.status === 'refused'
      ? answer
      : 'offline'
  } catch {
    return 'offline'
  }
}

export type SaveOutcome =
  | { status: 'sent' }
  /** Safe on the device; it is sent when the connection is back. */
  | { status: 'waiting' }
  | { status: 'refused'; message: string }
  /** Neither stored nor sent. */
  | { status: 'failed' }

type NewEntry = Pick<WaitingEntry, 'id' | 'payload' | 'look'>

/** Records a new entry: on the device, then on the server if it answers in time. */
export async function saveNew(entry: NewEntry): Promise<SaveOutcome> {
  if (!userId) return { status: 'failed' }
  const created = newEntry({ ...entry, userId }, Date.now())
  try {
    await addEntry(created)
  } catch {
    return saveDirectly(created)
  }
  const outcome = await settled(entry.id)
  // The sheet is still open with everything typed, so it takes the entry back to correct it.
  if (outcome.status === 'refused') {
    await changeEntry(entry.id, () => null)
    await changedHere()
  }
  return outcome
}

/** Changes an entry that waits. Null when it has been sent meanwhile. */
export async function saveChanged(
  id: string,
  payload: EntryPayload,
  look: EntryLook,
): Promise<SaveOutcome | null> {
  if (!(await changeEntry(id, (e) => changed(e, payload, look)))) return null
  return settled(id)
}

/** Deletes an entry that waits. False when it has been sent meanwhile. */
export async function remove(id: string): Promise<boolean> {
  const found = await changeEntry(id, withdrawn)
  await changedHere()
  void send()
  return found
}

/** Brings back an entry just deleted by `remove`, whether or not the server ever had it. */
export async function restore(entry: WaitingEntry) {
  await addEntry(restored(entry))
  await changedHere()
  void send()
}

/** Sends, and reports what became of one entry within the time a sheet waits. */
async function settled(id: string): Promise<SaveOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<'late'>((resolve) => {
    timer = setTimeout(() => resolve('late'), ANSWER_WAIT)
  })
  const first = await Promise.race([send(), late])
  clearTimeout(timer)
  const entry = (await allEntries()).find((e) => e.id === id)
  if (!entry) return { status: 'sent' }
  if (entry.problem) return { status: 'refused', message: entry.problem }
  if (first === 'late' && !state.trouble) set({ trouble: 'server' })
  // Asks the browser not to clear it when it runs out of space; it may say no.
  void navigator.storage?.persist?.().catch(() => {})
  await changedHere()
  return { status: 'waiting' }
}

/** Without storage on the device, an entry can only be sent at once. */
async function saveDirectly(entry: WaitingEntry): Promise<SaveOutcome> {
  const answer = await post(entry)
  if (typeof answer === 'string') return { status: 'failed' }
  if (answer.status === 'refused') return answer
  onSent()
  return { status: 'sent' }
}

/**
 * Every entry waiting on this device, whoever's it is: signing out clears them all. Null when the
 * storage cannot be read, because then there may be some.
 */
export async function countWaiting(): Promise<number | null> {
  try {
    return (await allEntries()).filter((e) => !e.withdrawn).length
  } catch {
    return null
  }
}

/** Forgets everything stored on this device. */
export async function clearDevice() {
  try {
    await clearEntries()
    await clearForm()
  } catch {
    // No storage, so nothing was stored.
  }
  await changedHere()
}
