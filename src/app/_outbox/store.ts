import type { QuickAddData } from '../_lib/money.ts'
import type { WaitingEntry } from './entry.ts'

// The device's own database (ADR 0012): entries waiting to be sent, and the names quick add needs
// when the app opens without a connection. No amounts of past entries, balances or totals.
const NAME = 'moneyverse'
const ENTRIES = 'entries'
const FORM = 'form'

let opened: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 2)
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1)
        request.result.createObjectStore(ENTRIES, { keyPath: 'id' })
      if (oldVersion < 2) request.result.createObjectStore(FORM)
    }
    request.onsuccess = () => {
      const db = request.result
      // The browser may close it, and another tab may need to upgrade it: open again next time.
      db.onclose = () => (opened = null)
      db.onversionchange = () => {
        db.close()
        opened = null
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    opened = null
    throw error
  })
  return opened
}

/** Runs `work` in one transaction and resolves only once it is safely stored. */
async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore, done: (value: T) => void) => void,
  name = ENTRIES,
): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, mode)
    let value: T
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(tx.error)
    work(tx.objectStore(name), (result) => (value = result))
  })
}

export const allEntries = () =>
  run<WaitingEntry[]>('readonly', (entries, done) => {
    const request = entries.getAll()
    request.onsuccess = () => done(request.result)
  })

export const addEntry = (entry: WaitingEntry) =>
  run<void>('readwrite', (entries) => void entries.put(entry))

/**
 * Reads an entry and writes what `change` makes of it (null deletes it) as one step, so two tabs,
 * or a change and an answer, never overwrite each other. Returns false when it is not there.
 */
export const changeEntry = (
  id: string,
  change: (entry: WaitingEntry) => WaitingEntry | null,
) =>
  run<boolean>('readwrite', (entries, done) => {
    const request = entries.get(id)
    request.onsuccess = () => {
      const entry = request.result as WaitingEntry | undefined
      done(!!entry)
      if (!entry) return
      const next = change(entry)
      if (next) entries.put(next)
      else entries.delete(id)
    }
  })

export const clearEntries = () =>
  run<void>('readwrite', (entries) => void entries.clear())

/** The last signed-in user's accounts and categories, as quick add shows them. */
export const readForm = () =>
  run<QuickAddData | undefined>(
    'readonly',
    (form, done) => {
      const request = form.get(FORM)
      request.onsuccess = () => done(request.result)
    },
    FORM,
  )

export const writeForm = (data: QuickAddData) =>
  run<void>('readwrite', (form) => void form.put(data, FORM), FORM)

export const clearForm = () =>
  run<void>('readwrite', (form) => void form.clear(), FORM)
