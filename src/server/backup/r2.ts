// Uploads a backup to Cloudflare R2 through its S3-compatible API (ADR 0006). One signed PUT per
// backup, so this is AWS Signature Version 4 by hand with node:crypto instead of an S3 SDK.
// Signing follows https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html;
// r2.test.ts checks it against the examples on that page.
import { createHash, createHmac } from 'node:crypto'
import type { BucketLike } from './run.ts'

export type SignInput = {
  method: string
  host: string
  /** The path, not yet encoded, e.g. `/moneyverse-backups/moneyverse-….sql.enc`. */
  path: string
  /** Headers to sign besides host, x-amz-date and x-amz-content-sha256. Names in any case. */
  headers?: Record<string, string>
  payloadHash: string
  date: Date
  region: string
  service: string
  accessKeyId: string
  secretAccessKey: string
}

const sha256 = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest('hex')
const hmac = (key: string | Buffer, data: string) =>
  createHmac('sha256', key).update(data).digest()

/** S3 encodes each path segment like RFC 3986 and keeps the slashes. */
function encodePath(path: string): string {
  return path
    .split('/')
    .map((segment) =>
      encodeURIComponent(segment).replace(
        /[!'()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      ),
    )
    .join('/')
}

/** Returns every header the request must send, Authorization included. */
export function signRequest(input: SignInput): Record<string, string> {
  const amzDate =
    input.date.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const day = amzDate.slice(0, 8)
  const headers: Record<string, string> = {
    host: input.host,
    'x-amz-content-sha256': input.payloadHash,
    'x-amz-date': amzDate,
  }
  for (const [name, value] of Object.entries(input.headers ?? {}))
    headers[name.toLowerCase()] = value.trim()
  const names = Object.keys(headers).sort()
  const canonicalRequest = [
    input.method,
    encodePath(input.path),
    '',
    ...names.map((name) => `${name}:${headers[name]}`),
    '',
    names.join(';'),
    input.payloadHash,
  ].join('\n')
  const scope = `${day}/${input.region}/${input.service}/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    sha256(canonicalRequest),
  ].join('\n')
  const signingKey = hmac(
    hmac(
      hmac(hmac(`AWS4${input.secretAccessKey}`, day), input.region),
      input.service,
    ),
    'aws4_request',
  )
  const signature = createHmac('sha256', signingKey)
    .update(stringToSign)
    .digest('hex')
  return {
    ...headers,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`,
  }
}

export type R2Config = {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  fetch: typeof fetch
  now?: () => Date
}

/** An R2 bucket reached over HTTPS with an API token's S3 credentials. */
export function r2Bucket(config: R2Config): BucketLike {
  const host = `${config.accountId}.r2.cloudflarestorage.com`
  return {
    async put(key, value, options) {
      const path = `/${config.bucket}/${key}`
      const metadata = Object.fromEntries(
        Object.entries(options?.customMetadata ?? {}).map(([name, v]) => [
          `x-amz-meta-${name.toLowerCase()}`,
          v,
        ]),
      )
      const headers = signRequest({
        method: 'PUT',
        host,
        path,
        headers: {
          // content-length is left to fetch, which sets it from the body; S3 does not need it signed.
          'content-type': 'application/octet-stream',
          ...metadata,
        },
        payloadHash: sha256(value),
        date: config.now?.() ?? new Date(),
        region: 'auto',
        service: 's3',
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      })
      delete headers.host
      const response = await config.fetch(
        `https://${host}${encodePath(path)}`,
        {
          method: 'PUT',
          headers,
          body: value as Uint8Array<ArrayBuffer>,
        },
      )
      if (!response.ok) {
        // S3 errors are XML with a short code, e.g. <Code>AccessDenied</Code>; no secrets in it.
        const code = /<Code>([^<]+)<\/Code>/.exec(await response.text())?.[1]
        throw new Error(
          `R2 answered ${response.status}${code ? ` (${code})` : ''} for ${key}`,
        )
      }
    },
  }
}
