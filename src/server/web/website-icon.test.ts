import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createServer, type Server } from 'node:https'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'
import type { Db } from '../db/client.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  fetchPublic,
  INTERNET,
  isPublicAddress,
  publicUrl,
  type Network,
} from './public-fetch.ts'
import {
  countIconTry,
  iconLinks,
  pngInIco,
  websiteIcon,
} from './website-icon.ts'

// Invented sites on this computer only: no test opens a real one.

describe('isPublicAddress', () => {
  it.each([
    '0.0.0.0',
    '10.0.0.1',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '198.18.0.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:8.8.8.8',
    '64:ff9b::7f00:1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '2001::1',
    '2001:db8::1',
    '2002:7f00:1::1',
    'not an address',
    '',
  ])('refuses %s', (address) => expect(isPublicAddress(address)).toBe(false))

  it.each([
    '8.8.8.8',
    '172.32.0.1',
    '100.128.0.1',
    '2606:4700:4700::1111',
    '2001:4860:4860::8888',
  ])('allows %s', (address) => expect(isPublicAddress(address)).toBe(true))
})

describe('publicUrl', () => {
  it.each([
    'http://bank.example.test/',
    'ftp://bank.example.test/',
    'file:///etc/passwd',
    'data:text/html,ahoj',
    'https://bank.example.test:8443/',
    'https://user:secret@bank.example.test/',
    'https://localhost/',
    'https://127.0.0.1/',
    'https://2130706433/',
    'https://0x7f.1/',
    'https://[::1]/',
    'https://[::ffff:127.0.0.1]/',
    'https://',
    `https://bank.example.test/${'a'.repeat(3_000)}`,
  ])('refuses %s', (address) =>
    expect(() => publicUrl(address)).toThrow('address'),
  )
})

describe('iconLinks', () => {
  const page = new URL('https://bank.example.test/cs/')
  it('takes the largest first and leaves out SVG and unsafe addresses', () => {
    expect(
      iconLinks(
        `<link rel="stylesheet" href="/a.css">
         <LINK REL='shortcut icon' HREF='small.png'>
         <link href="/big.png?a=1&amp;b=2" sizes="192x192" rel="icon">
         <link rel=apple-touch-icon href=//cdn.example.test/apple.png>
         <link rel="icon" type="image/svg+xml" href="/logo">
         <link rel="icon" href="/logo.svg?v=1">
         <link rel="icon" href="http://bank.example.test/plain.png">
         <link rel="icon" href="https://127.0.0.1/x.png">
         <link rel="icon">`,
        page,
      ),
    ).toEqual([
      'https://bank.example.test/big.png?a=1&b=2',
      'https://cdn.example.test/apple.png',
      'https://bank.example.test/cs/small.png',
    ])
  })

  it('stays quick on a page made to be slow', () => {
    const start = performance.now()
    for (const part of ['<link ', '<link a', '<link a=', 'a'])
      iconLinks('<link ' + part.repeat(80_000), page)
    iconLinks(`<link ${'a '.repeat(990)}>`.repeat(250), page)
    iconLinks(`<link ${'a'.repeat(1_990)}>`.repeat(250), page)
    expect(performance.now() - start).toBeLessThan(1_000)
  })
})

/** An ICO file with these pictures inside. */
function ico(...pictures: Buffer[]) {
  const head = Buffer.alloc(6 + pictures.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let start = head.length
  pictures.forEach((picture, i) => {
    head.writeUInt32LE(picture.length, 6 + i * 16 + 8)
    head.writeUInt32LE(start, 6 + i * 16 + 12)
    start += picture.length
  })
  return Buffer.concat([head, ...pictures])
}
const png = (size: number, background = '#1f3a5f') =>
  sharp({ create: { width: size, height: size, channels: 3, background } })
    .png()
    .toBuffer()

describe('pngInIco', () => {
  it('finds the largest PNG, and nothing in other or broken files', async () => {
    const [small, large] = [await png(16), await png(256)]
    expect(pngInIco(ico(small, large, Buffer.alloc(900)))).toEqual(large)
    expect(pngInIco(ico(Buffer.alloc(40)))).toBeNull()
    expect(pngInIco(small)).toBeNull()
    expect(pngInIco(Buffer.from([0, 0, 1, 0, 255, 255]))).toBeNull()
    expect(pngInIco(Buffer.alloc(0))).toBeNull()
    const lying = ico(small)
    lying.writeUInt32LE(0xfffffff0, 18)
    expect(pngInIco(lying)).toBeNull()
  })
})

describe('with a site', () => {
  let dir: string
  let server: Server
  let network: Network
  let requests: string[]
  let headers: IncomingMessage['headers'][]
  let answer: (path: string, response: ServerResponse, host: string) => void
  // Names and where they lead; one leads to a private address, one to both kinds.
  const names: Record<string, string[]> = {
    'bank.example.test': ['127.0.0.1'],
    'www.bank.example.test': ['127.0.0.1'],
    'cdn.example.test': ['127.0.0.1'],
    'inside.example.test': ['10.0.0.1'],
    'both.example.test': ['127.0.0.1', '169.254.169.254'],
  }

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'moneyverse-site-'))
    const [key, cert] = [path.join(dir, 'key.pem'), path.join(dir, 'cert.pem')]
    // Made for each run, so no private key is in the repository.
    execFileSync(
      'openssl',
      [
        ...'req -x509 -newkey rsa:2048 -nodes -days 1'.split(' '),
        ...['-subj', '/CN=example.test'],
        ...[
          '-addext',
          'subjectAltName=DNS:*.example.test,DNS:www.bank.example.test',
        ],
        ...['-keyout', key, '-out', cert],
      ],
      { stdio: 'ignore' },
    )
    const ca = await readFile(cert, 'utf8')
    server = createServer(
      { key: await readFile(key), cert: ca },
      (req, res) => {
        requests.push(`${req.headers.host}${req.url}`)
        headers.push(req.headers)
        answer(req.url!, res, req.headers.host!)
      },
    )
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    network = {
      resolve: async (host) => {
        if (!names[host]) throw new Error('ENOTFOUND')
        return names[host].map((address) => ({ address, family: 4 }))
      },
      // This computer stands in for the internet; everything else keeps the real rule.
      isPublic: (address) =>
        address === '127.0.0.1' || INTERNET.isPublic(address),
      port: (server.address() as AddressInfo).port,
      ca,
      requestMs: 400,
    }
  })
  afterAll(async () => {
    server.closeAllConnections()
    await new Promise((done) => server.close(done))
    await rm(dir, { recursive: true, force: true })
  })
  beforeEach(() => {
    requests = []
    headers = []
  })

  const site = (pages: Record<string, string | Buffer>) => {
    answer = (at, response) => {
      if (at in pages) response.end(pages[at])
      else response.writeHead(404).end()
    }
  }
  const get = (address: string, longer: 'cut' | 'refuse' = 'refuse') =>
    fetchPublic(new URL(address), {
      accept: 'text/html',
      maxBytes: 1_000,
      longer,
      signal: AbortSignal.timeout(2_000),
      network,
    })

  it('makes a picture of the icon the page names, and tells the site nothing', async () => {
    site({
      '/': '<link rel="icon" sizes="64x64" href="https://cdn.example.test/i.png">',
      '/i.png': await png(64),
    })
    const icon = await websiteIcon('www.bank.example.test', network)
    expect(icon).toMatchObject({ website: 'bank.example.test' })
    expect(requests).toEqual([
      'www.bank.example.test/',
      'cdn.example.test/i.png',
    ])
    for (const sent of headers) {
      expect(sent).not.toHaveProperty('cookie')
      expect(sent).not.toHaveProperty('referer')
      expect(sent['user-agent']).not.toContain('moneyverse')
    }
  })

  it('falls back to the usual addresses, also when the page is refused', async () => {
    site({ '/favicon.ico': ico(await png(16), await png(48)) })
    expect(
      await websiteIcon('https://bank.example.test/x', network),
    ).toHaveProperty('data')
    expect(requests).toEqual([
      'bank.example.test/x',
      'bank.example.test/apple-touch-icon.png',
      'bank.example.test/favicon.ico',
    ])
  })

  it('takes nothing that is no picture or too small', async () => {
    site({
      '/': '<link rel="icon" href="/a.png"><link rel="icon" href="/b.png">',
      '/a.png': '<svg xmlns="http://www.w3.org/2000/svg"/>',
      '/b.png': await png(16),
    })
    expect(await websiteIcon('bank.example.test', network)).toEqual({
      failed: 'no-icon',
    })
  })

  it.each([
    ['inside.example.test', 'not-public'],
    ['both.example.test', 'not-public'],
    ['unknown.example.test', 'network'],
    ['127.0.0.1', 'address'],
    ['localhost', 'address'],
    ['ftp://bank.example.test', 'address'],
    ['', 'address'],
  ])('does not open %s', async (address, failed) => {
    site({})
    expect(await websiteIcon(address, network)).toEqual({ failed })
    expect(requests).toEqual([])
  })

  it('checks redirects like the first address', async () => {
    for (const location of [
      'https://inside.example.test/',
      'https://127.0.0.1/',
      'http://bank.example.test/',
      'https://bank.example.test:22/',
      'file:///etc/passwd',
    ]) {
      requests = []
      answer = (_, response) => response.writeHead(302, { location }).end()
      await expect(get('https://bank.example.test/')).rejects.toThrow(
        /address|not-public/,
      )
      expect(requests).toEqual(['bank.example.test/'])
    }
  })

  it('does not load an icon from inside the network either', async () => {
    site({
      '/': '<link rel="icon" href="https://inside.example.test/i.png">',
    })
    expect(await websiteIcon('bank.example.test', network)).toEqual({
      failed: 'no-icon',
    })
    expect(requests.some((r) => r.startsWith('inside'))).toBe(false)
  })

  it('follows three redirects and no more', async () => {
    let redirects = 3
    answer = (_, response) => {
      if (redirects-- > 0) response.writeHead(301, { location: '/dal' }).end()
      else response.end('ahoj')
    }
    expect((await get('https://bank.example.test/')).body.toString()).toBe(
      'ahoj',
    )
    redirects = Infinity
    await expect(get('https://bank.example.test/')).rejects.toThrow('redirects')
  })

  it('stops at the size limit, whatever the site says about it', async () => {
    let written = 0
    answer = (_, response) => {
      const more = () => {
        written += 500
        if (!response.destroyed && written < 5_000_000)
          response.write('a'.repeat(500), () => setImmediate(more))
      }
      more()
    }
    await expect(get('https://bank.example.test/')).rejects.toThrow('too-large')
    const cut = await get('https://bank.example.test/', 'cut')
    expect(cut.body.length).toBe(1_000)
    expect(written).toBeLessThan(5_000_000)
  })

  it('unpacks gzip, but only up to the size limit', async () => {
    const send = (body: Buffer) => {
      answer = (_, response) =>
        response.writeHead(200, { 'content-encoding': 'gzip' }).end(body)
    }
    send(gzipSync('ahoj'))
    const { body } = await get('https://bank.example.test/')
    expect(body.toString()).toBe('ahoj')
    // 50 MB in about 50 kB.
    send(gzipSync(Buffer.alloc(50_000_000)))
    await expect(get('https://bank.example.test/')).rejects.toThrow('too-large')
    const cut = await get('https://bank.example.test/', 'cut')
    expect(cut.body.length).toBe(1_000)
    for (const broken of [
      Buffer.from('x'),
      gzipSync('a'.repeat(900)).subarray(0, 15),
    ]) {
      send(broken)
      await expect(get('https://bank.example.test/')).rejects.toThrow(
        'encoding',
      )
    }
  })

  it('refuses other compression and unfinished answers', async () => {
    answer = (_, response) =>
      response.writeHead(200, { 'content-encoding': 'br' }).end('x')
    await expect(get('https://bank.example.test/')).rejects.toThrow('encoding')
    answer = (_, response) => {
      response.writeHead(200, { 'content-length': '100' })
      response.write('x', () => response.destroy())
    }
    await expect(get('https://bank.example.test/')).rejects.toThrow('network')
  })

  it('gives up on a site that hangs or drips', async () => {
    const start = performance.now()
    answer = () => {}
    await expect(get('https://bank.example.test/')).rejects.toThrow('network')
    answer = (_, response) => {
      const drip = setInterval(() => response.write('a'), 50)
      response.on('close', () => clearInterval(drip))
    }
    await expect(get('https://bank.example.test/')).rejects.toThrow('network')
    expect(performance.now() - start).toBeLessThan(1_500)
  })

  it('refuses a site whose certificate is not trusted', async () => {
    site({ '/': 'ahoj' })
    await expect(
      fetchPublic(new URL('https://bank.example.test/'), {
        accept: '*/*',
        maxBytes: 10,
        longer: 'cut',
        signal: AbortSignal.timeout(2_000),
        network: { ...network, ca: undefined },
      }),
    ).rejects.toThrow('network')
    expect(requests).toEqual([])
  })
})

describe('countIconTry', () => {
  let db: Db
  let cleanup: () => Promise<void>
  beforeEach(async () => ({ db, cleanup } = await createTestDb()))
  afterEach(() => cleanup())

  it('allows 20 tries an hour for each user', async () => {
    const [me, other] = [await createTestUser(db), await createTestUser(db)]
    const now = Date.UTC(2026, 11, 22, 12)
    const tries = await Promise.all(
      Array.from({ length: 22 }, () => countIconTry(db, me, now)),
    )
    expect(tries.filter(Boolean)).toHaveLength(20)
    expect(await countIconTry(db, other, now)).toBe(true)
    expect(await countIconTry(db, me, now + 3_599_000)).toBe(false)
    expect(await countIconTry(db, me, now + 3_600_000)).toBe(true)
  })
})
