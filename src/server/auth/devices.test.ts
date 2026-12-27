// MON-136: a user ends their own sessions and removes their own passkeys, never someone else's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { passkey } from '../db/schema.ts'
import {
  authRequest,
  createTestAuth,
  createTestUser,
} from '../test/database.ts'
import { SESSION_COOKIE, signedSessionValue } from './dev-sign-in.ts'
import {
  deviceName,
  endOtherSessions,
  endSession,
  listDevices,
  listPasskeys,
  removePasskey,
} from './devices.ts'

let t: Awaited<ReturnType<typeof createTestAuth>>
let me: string
let other: string

beforeEach(async () => {
  t = await createTestAuth()
  me = await createTestUser(t.db)
  other = await createTestUser(t.db)
})
afterEach(() => t.cleanup())

/** Signs in and says how the server answers that device's next request. */
async function signIn(userId: string) {
  const secret = 'test-secret-that-is-at-least-32-characters-long'
  const cookie = `${SESSION_COOKIE}=${await signedSessionValue(t.auth, secret, userId)}`
  const ask = async () => {
    const request = authRequest('/get-session')
    request.headers.set('cookie', cookie)
    return (await (await t.auth.handler(request)).json()) as {
      session: { id: string }
    } | null
  }
  return {
    id: (await ask())!.session.id,
    signedIn: async () => !!(await ask()),
  }
}

async function addPasskey(userId: string, aaguid?: string) {
  const id = crypto.randomUUID()
  await t.db.insert(passkey).values({
    id,
    userId,
    publicKey: 'invented',
    credentialID: `credential-${id}`,
    counter: 0,
    deviceType: 'multiDevice',
    backedUp: true,
    createdAt: new Date(),
    aaguid,
  })
  return id
}

describe('signed-in devices', () => {
  it('lists this device first and only the user’s own', async () => {
    const phone = await signIn(me)
    const laptop = await signIn(me)
    await signIn(other)
    const devices = await listDevices(t.db, me, phone.id)
    expect(devices.map((d) => [d.id, d.current])).toEqual([
      [phone.id, true],
      [laptop.id, false],
    ])
    // Nothing that could be used to sign in.
    expect(Object.keys(devices[0]).sort()).toEqual([
      'current',
      'id',
      'lastUsedAt',
      'name',
    ])
  })

  it('leaves out a session that has expired', async () => {
    const phone = await signIn(me)
    const later = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000)
    expect(await listDevices(t.db, me, phone.id, later)).toEqual([])
  })

  it('ends one at once, but not the one asking', async () => {
    const phone = await signIn(me)
    const lost = await signIn(me)
    expect(await endSession(t.db, me, phone.id, lost.id)).toBe(true)
    expect(await lost.signedIn()).toBe(false)
    expect(await endSession(t.db, me, phone.id, phone.id)).toBe(false)
    expect(await phone.signedIn()).toBe(true)
  })

  it('ends all the others and leaves other users alone', async () => {
    const phone = await signIn(me)
    const lost = [await signIn(me), await signIn(me)]
    const theirs = await signIn(other)
    expect(await endSession(t.db, me, phone.id, theirs.id)).toBe(false)
    await endOtherSessions(t.db, me, phone.id)
    expect(await Promise.all(lost.map((d) => d.signedIn()))).toEqual([
      false,
      false,
    ])
    expect(await phone.signedIn()).toBe(true)
    expect(await theirs.signedIn()).toBe(true)
  })
})

describe('passkeys', () => {
  it('names the password manager and lists only the user’s own', async () => {
    const id = await addPasskey(me, 'fbfc3007-154e-4ecc-8c0b-6e020557d7bd')
    await addPasskey(other)
    const mine = await listPasskeys(t.db, me)
    expect(mine.map((p) => p.id)).toEqual([id])
    expect(mine[0].name).toMatch(/iCloud|Apple/)
    expect((await listPasskeys(t.db, other))[0].name).toBeNull()
  })

  it('removes one, never the last and never another user’s', async () => {
    const [old, current] = [await addPasskey(me), await addPasskey(me)]
    const theirs = [await addPasskey(other), await addPasskey(other)]
    expect(await removePasskey(t.db, me, theirs[0])).toBe(false)
    expect(await listPasskeys(t.db, other)).toHaveLength(2)
    expect(await removePasskey(t.db, me, old)).toBe(true)
    expect(await removePasskey(t.db, me, current)).toBe(false)
    expect((await listPasskeys(t.db, me)).map((p) => p.id)).toEqual([current])
  })

  it('keeps one when two are removed at the same time', async () => {
    const two = [await addPasskey(me), await addPasskey(me)]
    await Promise.all(two.map((id) => removePasskey(t.db, me, id)))
    expect(await listPasskeys(t.db, me)).toHaveLength(1)
  })
})

describe('deviceName', () => {
  it('says the browser and the system', () => {
    const webkit = 'AppleWebKit/605.1.15 (KHTML, like Gecko)'
    for (const [agent, name] of [
      [
        `Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) ${webkit} Version/26.1 Mobile/15E148 Safari/604.1`,
        'Safari · iPhone',
      ],
      [
        'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
        'Chrome · Android',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        'Edge · Windows',
      ],
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0',
        'Firefox · Mac',
      ],
      ['curl/8.0', null],
      ['', null],
    ] as const)
      expect(deviceName(agent)).toBe(name)
    expect(deviceName(null)).toBeNull()
  })
})
