import { describe, expect, it } from 'vitest'
import { r2Bucket, signRequest } from './r2.ts'

// AWS's published example credentials and requests, from
// https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
const example = {
  host: 'examplebucket.s3.amazonaws.com',
  date: new Date('2013-05-24T00:00:00Z'),
  region: 'us-east-1',
  service: 's3',
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
}
const signature = (headers: Record<string, string>) =>
  /Signature=([0-9a-f]+)/.exec(headers.authorization)?.[1]

describe('signRequest', () => {
  it('matches the AWS example GET Object', () => {
    const headers = signRequest({
      ...example,
      method: 'GET',
      path: '/test.txt',
      headers: { Range: 'bytes=0-9' },
      payloadHash:
        'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    })
    expect(headers.authorization).toContain(
      'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date',
    )
    expect(signature(headers)).toBe(
      'f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    )
  })

  it('matches the AWS example PUT Object, with a character to encode', () => {
    const headers = signRequest({
      ...example,
      method: 'PUT',
      path: '/test$file.text',
      headers: {
        Date: 'Fri, 24 May 2013 00:00:00 GMT',
        'x-amz-storage-class': 'REDUCED_REDUNDANCY',
      },
      payloadHash:
        '44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072',
    })
    expect(signature(headers)).toBe(
      '98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd',
    )
  })
})

describe('r2Bucket', () => {
  const config = {
    accountId: 'invented-account',
    accessKeyId: 'invented-key-id',
    secretAccessKey: 'invented-secret',
    bucket: 'moneyverse-backups',
    now: () => new Date('2026-12-20T02:30:00Z'),
  }

  it('PUTs the object with metadata and a signature', async () => {
    let seen: { url: string; init?: RequestInit } | undefined
    const bucket = r2Bucket({
      ...config,
      fetch: (async (url: string, init?: RequestInit) => {
        seen = { url, init }
        return new Response(null, { status: 200 })
      }) as unknown as typeof fetch,
    })
    await bucket.put(
      'moneyverse-2026-12-20T02-30.sql.enc',
      new Uint8Array([1, 2, 3]),
      {
        customMetadata: { plainBytes: '10' },
      },
    )
    expect(seen?.url).toBe(
      'https://invented-account.r2.cloudflarestorage.com/moneyverse-backups/moneyverse-2026-12-20T02-30.sql.enc',
    )
    const headers = seen?.init?.headers as Record<string, string>
    expect(seen?.init?.method).toBe('PUT')
    expect(headers['x-amz-meta-plainbytes']).toBe('10')
    expect(headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=invented-key-id\/20261220\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date;x-amz-meta-plainbytes, Signature=[0-9a-f]{64}$/,
    )
    expect(headers.host).toBeUndefined()
  })

  it('reports the status and S3 error code, never the credentials', async () => {
    const bucket = r2Bucket({
      ...config,
      fetch: (async () =>
        new Response(
          '<?xml version="1.0"?><Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>',
          { status: 403 },
        )) as unknown as typeof fetch,
    })
    const error = await bucket
      .put('x.sql.enc', new Uint8Array([1]))
      .catch((e: Error) => e)
    expect(String(error)).toBe(
      'Error: R2 answered 403 (AccessDenied) for x.sql.enc',
    )
    expect(String(error)).not.toContain('invented-secret')
  })
})
