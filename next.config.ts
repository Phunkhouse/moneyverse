import type { NextConfig } from 'next'
import { BASE_CSP } from './src/server/csp.ts'
import packageJson from './package.json' with { type: 'json' }
import { ACTION_MAX_BYTES } from './src/server/money/limits.ts'
import { versionNumber } from './src/server/version.ts'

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
]

// What src/proxy.ts leaves alone (its matcher), so it gives these no Content-Security-Policy. Not
// every path: a second policy beside a page's own could replace it (ADR 0022).
const besideTheProxy = [
  '/api/:path(auth/.*|cron/.*|entries)',
  '/_next/:path*',
  '/icons/:path*',
  '/:file(icon\\.svg|apple-icon\\.png|favicon\\.ico|sw\\.js|opening\\.html|manifest\\.webmanifest)',
]

// Names the service worker's files (public/sw.js), so every build brings its own.
const buildVersion = process.env.VERCEL_DEPLOYMENT_ID ?? Date.now().toString(36)

// Addresses were Czech until MON-66 (ADR 0016). Saved links and open invites still use them; the
// browser carries an invite's token, the part after #, over by itself.
const oldAddresses = {
  '/ucty/:path*': '/accounts/:path*',
  '/transakce': '/transactions',
  '/kategorie': '/categories',
  '/grafy': '/charts',
  '/nastaveni': '/settings',
  '/prihlaseni': '/sign-in',
  '/prihlaseni/ukazka': '/sign-in/demo',
  '/pozvanka': '/invite',
}

const nextConfig: NextConfig = {
  env: {
    BUILD_VERSION: buildVersion,
    // The version shown in Settings (docs/runbook.md). Only Vercel names the commit.
    BUILD_NUMBER: versionNumber(
      packageJson.version,
      process.env.VERCEL_GIT_COMMIT_MESSAGE,
    ),
    BUILD_TIME: new Date().toISOString(),
    BUILD_COMMIT: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
  },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // Imports of an export file (AC-13) arrive through a server action; about ten years of data.
    serverActions: { bodySizeLimit: ACTION_MAX_BYTES },
  },
  async redirects() {
    return [
      ...Object.entries(oldAddresses).map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
      {
        source: '/plan',
        has: [{ type: 'query', key: 'zobrazeni', value: 'kalendar' }],
        // Next passes the old query on, so without this it would redirect to itself for ever.
        missing: [{ type: 'query', key: 'view' }],
        destination: '/plan?view=calendar',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      ...besideTheProxy.map((source) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: BASE_CSP }],
      })),
    ]
  },
}

export default nextConfig
