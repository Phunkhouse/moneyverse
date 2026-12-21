import type { Metadata, Viewport } from 'next'
import { DM_Sans } from 'next/font/google'
import { cs } from '@/ui/messages.ts'
import { themeScript } from '@subfloor/core'
import { THEME_STORAGE_KEY } from '@/ui/theme.ts'
import { TrackInput } from '@/ui/TrackInput.tsx'
import './globals.scss'
// After globals.scss, which names the layer order (ADR 0007).
import '@subfloor/core/base.css'

// Self-hosted at build time by next/font; latin-ext carries the Czech letters. One variable file
// holds every weight, and the optical size axis draws the large figures as the design does.
const dmSans = DM_Sans({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz'],
  variable: '--font-dm-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: cs.app.name, template: `%s · ${cs.app.name}` },
  description: cs.app.description,
  applicationName: cs.app.name,
  appleWebApp: { capable: true, title: cs.app.name, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // --bg of each theme in globals.scss: metadata cannot read a CSS variable, so change both.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f1ea' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1815' },
  ],
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="cs" className={dmSans.variable} suppressHydrationWarning>
      <head>
        {/* Subfloor's: applies the saved theme before the first paint (ADR 0007). */}
        <script
          dangerouslySetInnerHTML={{ __html: themeScript(THEME_STORAGE_KEY) }}
        />
      </head>
      <body>
        <TrackInput />
        {children}
      </body>
    </html>
  )
}
