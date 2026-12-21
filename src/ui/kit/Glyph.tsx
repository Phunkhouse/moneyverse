import type { CSSProperties } from 'react'
import type { Tint } from './Card.tsx'
import styles from './Glyph.module.scss'

const TINTS: Tint[] = ['terra', 'sage', 'ochre', 'plum', 'slate']

function hash(text: string) {
  let h = 0
  for (const char of text) h = (h * 31 + char.codePointAt(0)!) >>> 0
  return h
}

/** Two letters of a name, upper case: "Jídlo" → "JÍ", "Mzda a odměny" → "MO". */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters =
    words.length > 1
      ? words[0][0] + words[words.length - 1][0]
      : [...(words[0] ?? '?')].slice(0, 2).join('')
  return letters.toLocaleUpperCase('cs-CZ')
}

/** The category or account icon: two letters on a named colour picked by the `seed`. */
export function Glyph({ name, seed }: { name: string; seed: string }) {
  const tint = TINTS[hash(seed) % TINTS.length]
  return (
    <span
      className={styles.glyph}
      style={{ '--tint': `var(--${tint})` } as CSSProperties}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}
