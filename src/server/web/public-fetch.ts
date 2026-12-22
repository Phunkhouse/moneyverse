// Opens an address a user typed (ADR 0013). A server can reach places a user must not reach through
// it (SSRF), so every request, redirects included, goes only to a public address over HTTPS, and the
// address checked is the one connected to.
import { lookup as dnsLookup } from 'node:dns/promises'
import { request } from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { createGunzip } from 'node:zlib'

const MAX_REDIRECTS = 3
const REQUEST_MS = 5_000

export type Refusal =
  | 'address'
  | 'not-public'
  | 'network'
  | 'status'
  | 'redirects'
  | 'encoding'
  | 'too-large'

/** Why nothing was loaded. For logs only: users get one message, which tells nothing apart. */
export class WebError extends Error {
  readonly kind: Refusal
  constructor(kind: Refusal) {
    super(kind)
    this.name = 'WebError'
    this.kind = kind
  }
}

// The IANA special-purpose ranges. IPv6 is the other way round: only global unicast, less these.
const blocked = new BlockList()
for (const range of [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/4',
  '240.0.0.0/4',
]) {
  const [address, bits] = range.split('/')
  blocked.addSubnet(address, Number(bits), 'ipv4')
}
for (const range of ['2001::/23', '2001:db8::/32', '2002::/16', '3fff::/20']) {
  const [address, bits] = range.split('/')
  blocked.addSubnet(address, Number(bits), 'ipv6')
}
const globalUnicast = new BlockList()
globalUnicast.addSubnet('2000::', 3, 'ipv6')

export function isPublicAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 4) return !blocked.check(address, 'ipv4')
  return (
    version === 6 &&
    globalUnicast.check(address, 'ipv6') &&
    !blocked.check(address, 'ipv6')
  )
}

/** An address that may be opened: HTTPS on its usual port, a name with a dot, nothing hidden in it. */
export function publicUrl(value: string, base?: URL): URL {
  let url: URL
  try {
    url = new URL(value, base)
  } catch {
    throw new WebError('address')
  }
  if (
    value.length > 2_048 ||
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== '' ||
    // Node does not ask `lookup` about these, so they would skip the check below.
    isIP(url.hostname.replace(/^\[|\]$/g, '')) !== 0 ||
    !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(url.hostname)
  )
    throw new WebError('address')
  url.hash = ''
  return url
}

/** What tests replace to reach their own server; the app always uses `INTERNET`. */
export type Network = {
  resolve: (host: string) => Promise<{ address: string; family: number }[]>
  isPublic: (address: string) => boolean
  port: number
  ca?: string
  requestMs: number
}
export const INTERNET: Network = {
  resolve: (host) => dnsLookup(host, { all: true }),
  isPublic: isPublicAddress,
  port: 443,
  requestMs: REQUEST_MS,
}

type Options = {
  accept: string
  maxBytes: number
  /** Past `maxBytes`: keep what came, or refuse. */
  longer: 'cut' | 'refuse'
  /** Ends the whole task, however many requests it takes. */
  signal: AbortSignal
  network?: Network
}
export type Loaded = { url: URL; body: Buffer }

/** Loads a public address, following at most three redirects, each checked like the first. */
export async function fetchPublic(
  from: URL,
  options: Options,
): Promise<Loaded> {
  let url = from
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const answer = await load(publicUrl(url.href), options)
    if (Buffer.isBuffer(answer)) return { url, body: answer }
    url = publicUrl(answer.location, url)
  }
  throw new WebError('redirects')
}

function load(
  url: URL,
  { accept, maxBytes, longer, signal, network = INTERNET }: Options,
): Promise<Buffer | { location: string }> {
  // Node connects to what this gives it, so a name cannot point elsewhere a moment later.
  const lookup: LookupFunction = (host, { all }, done) => {
    network.resolve(host).then(
      (found) => {
        if (!found.length || !found.every((a) => network.isPublic(a.address)))
          done(new WebError('not-public'), '')
        else if (all) done(null, found)
        else done(null, found[0].address, found[0].family)
      },
      () => done(new WebError('network'), ''),
    )
  }
  return new Promise((resolve, reject) => {
    const fail = (error: unknown) =>
      reject(error instanceof WebError ? error : new WebError('network'))
    const sent = request(
      {
        host: url.hostname,
        port: network.port,
        path: url.pathname + url.search,
        ca: network.ca,
        lookup,
        // A connection of its own: a kept one would skip the lookup.
        agent: false,
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(network.requestMs),
        ]),
        headers: {
          host: url.hostname,
          accept,
          'accept-encoding': 'identity',
          'user-agent': 'Mozilla/5.0 (compatible; icon fetcher)',
        },
      },
      (response) => {
        const finish = (value: Buffer | { location: string }) => {
          resolve(value)
          response.destroy()
        }
        const refuse = (kind: Refusal) => {
          reject(new WebError(kind))
          response.destroy()
        }
        response.on('error', fail)
        const status = response.statusCode ?? 0
        const { location } = response.headers
        if ([301, 302, 303, 307, 308].includes(status) && location)
          return finish({ location })
        if (status !== 200) return refuse('status')
        const encoding = response.headers['content-encoding'] ?? 'identity'
        if (encoding !== 'identity' && encoding !== 'gzip')
          return refuse('encoding')
        // Some sites compress whatever they are asked. The limit counts what comes out, piece by
        // piece, so a small answer cannot unpack to a huge one.
        const body =
          encoding === 'gzip' ? response.pipe(createGunzip()) : response
        const parts: Buffer[] = []
        let size = 0
        body.on('data', (part: Buffer) => {
          if (size > maxBytes) return
          parts.push(part)
          size += part.length
          if (size <= maxBytes) return
          body.destroy()
          if (longer === 'refuse') refuse('too-large')
          else finish(Buffer.concat(parts).subarray(0, maxBytes))
        })
        body.on('end', () => finish(Buffer.concat(parts)))
        body.on('error', () => refuse('encoding'))
        // Ended early: neither whole nor an error of its own.
        response.on('close', () => {
          if (response.complete) return
          body.destroy()
          reject(new WebError('network'))
        })
      },
    )
    sent.on('error', fail)
    sent.end()
  })
}
