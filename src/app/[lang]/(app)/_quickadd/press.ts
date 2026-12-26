import { useState, useSyncExternalStore } from 'react'

/** How long after a finger lifts its click can still come. */
const CLICK_WAIT = 350

let pressed = false
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: boolean) {
  clearTimeout(timer)
  if (pressed === next) return
  pressed = next
  listeners.forEach((listener) => listener())
}
function endIn(wait: number) {
  clearTimeout(timer)
  timer = setTimeout(() => set(false), wait)
}

const onDown = () => set(true)
const onUp = () => endIn(CLICK_WAIT)
// After the click has reached what was pressed.
const onClick = () => endIn(0)
const onCancel = () => set(false)

const EVENTS = [
  ['pointerdown', onDown],
  ['pointerup', onUp],
  ['click', onClick],
  ['pointercancel', onCancel],
] as const

function subscribe(listener: () => void) {
  if (listeners.size === 0)
    for (const [name, handler] of EVENTS)
      document.addEventListener(name, handler, true)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    for (const [name, handler] of EVENTS)
      document.removeEventListener(name, handler, true)
    clearTimeout(timer)
    pressed = false
  }
}

/**
 * The value as it was when a press began, until the press is over. For what moves the page when it
 * appears: otherwise a button slides away under the finger, and its click is lost (MON-92).
 */
export function useSteady<T>(value: T): T {
  const held = useSyncExternalStore(
    subscribe,
    () => pressed,
    () => false,
  )
  const [shown, setShown] = useState(value)
  if (!held && shown !== value) setShown(value)
  return held ? shown : value
}
