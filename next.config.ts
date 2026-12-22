import type { NextConfig } from 'next'
import { IMPORT_MAX_BYTES } from './src/server/money/limits.ts'

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains',
  },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)',
  },
  // Directives that do not affect Next's scripts. A script-src policy with nonces is a follow-up.
  {
    key: 'Content-Security-Policy',
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
]

// Names the service worker's files (public/sw.js), so every build brings its own.
const buildVersion = process.env.VERCEL_DEPLOYMENT_ID ?? Date.now().toString(36)

const nextConfig: NextConfig = {
  env: { BUILD_VERSION: buildVersion },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // Imports of an export file (AC-13) arrive through a server action; about ten years of data.
    serverActions: { bodySizeLimit: IMPORT_MAX_BYTES },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
