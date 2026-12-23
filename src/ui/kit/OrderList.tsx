'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { useWords } from '#words'
import { IconButton } from './IconButton.tsx'
import { ArrowDownIcon, ArrowUpIcon, GripIcon } from './icons.tsx'
import { dropAt, moved, shiftOf } from './order.ts'
import styles from './OrderList.module.scss'

export type OrderItem = {
  id: string
  name: string
  /** A mark before the name; decorative. */
  lead?: ReactNode
}

type Props = {
  /** The list's name for screen readers. */
  label: string
  /** In the current order. */
  items: OrderItem[]
  onChange: (ids: string[]) => void
  /** A line across the list: items from this place on are `label`, such as "Not shown". */
  cut?: { after: number; label: string }
}

type Drag = {
  id: string
  from: number
  to: number
  /** How far the row has gone, in pixels. */
  by: number
}

/** Near the edge of what scrolls, dragging scrolls it. */
const EDGE = 48
const SPEED = 7

/**
 * A list put in order by dragging a row by its handle, or a place at a time with its arrows, which
 * the keyboard and screen readers use. Our own, as Subfloor has none. The caller saves the order.
 */
export function OrderList({ label, items, onChange, cut }: Props) {
  const { t } = useWords()

  const list = useRef<HTMLOListElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [said, setSaid] = useState('')
  const stop = useRef<(() => void) | null>(null)
  /** The arrow to focus once its row has moved: moving a row in the page can drop the focus. */
  const refocus = useRef<{ id: string; up: boolean } | null>(null)

  useEffect(() => () => stop.current?.(), [])
  useLayoutEffect(() => {
    const next = refocus.current
    if (!next) return
    refocus.current = null
    const row = list.current?.querySelector(
      `[data-id="${CSS.escape(next.id)}"]`,
    )
    const [up, down] = row?.querySelectorAll('button') ?? []
    // At the end of the list only the other arrow still works.
    const first = next.up ? up : down
    ;(first?.disabled ? (next.up ? down : up) : first)?.focus()
  }, [items])

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= items.length) return
    onChange(moved(items, from, to).map((i) => i.id))
    const place = t.order.place(items[from].name, to + 1, items.length)
    setSaid(cut && to >= cut.after ? `${place}. ${cut.label}` : place)
  }

  function start(event: PointerEvent<HTMLElement>, from: number) {
    if (event.button !== 0 || !event.isPrimary || !list.current) return
    // No text selection or scrolling meanwhile; the handle's own CSS stops touch scrolling.
    event.preventDefault()
    const handle = event.currentTarget
    const { pointerId } = event
    const { id } = items[from]
    const scroller = scrollerOf(list.current)
    const rows = [...list.current.children].map((li) => {
      const { top, height } = li
        .querySelector('[data-row]')!
        .getBoundingClientRect()
      return { top, height }
    })
    const startY = event.clientY
    const startScroll = scroller.scrollTop
    let y = startY
    let to = from
    let frame = 0

    const update = () => {
      const by = y - startY + scroller.scrollTop - startScroll
      to = dropAt(rows, from, by)
      setDrag({ id, from, to, by })
    }
    const scroll = () => {
      const { top, bottom } = scroller.getBoundingClientRect()
      const step = y < top + EDGE ? -SPEED : y > bottom - EDGE ? SPEED : 0
      // Only as far as the list goes, or a row held at the edge would run on for ever.
      const before = scroller.scrollTop
      if (step && y !== startY) scroller.scrollTop += step
      if (scroller.scrollTop !== before) update()
      frame = requestAnimationFrame(scroll)
    }
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return
      y = e.clientY
      update()
    }
    const finish = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return
      end()
      if (e.type === 'pointerup') move(from, to)
    }
    const end = () => {
      cancelAnimationFrame(frame)
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', finish)
      handle.removeEventListener('pointercancel', finish)
      stop.current = null
      setDrag(null)
    }
    stop.current?.()
    stop.current = end
    handle.setPointerCapture(pointerId)
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', finish)
    handle.addEventListener('pointercancel', finish)
    frame = requestAnimationFrame(scroll)
    update()
  }

  return (
    <>
      <ol
        ref={list}
        aria-label={label}
        className={`${styles.list} ${drag ? styles.dragging : ''}`}
      >
        {items.map(({ id, name, lead }, index) => (
          <li
            key={id}
            data-id={id}
            className={cut?.after === index ? styles.cut : undefined}
          >
            {cut?.after === index && <p>{cut.label}</p>}
            <div
              data-row
              className={`${styles.row} ${drag?.id === id ? styles.held : ''}`}
              style={
                drag
                  ? ({
                      '--by':
                        drag.id === id
                          ? `${drag.by}px`
                          : `${shiftOf(index, drag) * 100}%`,
                    } as CSSProperties)
                  : undefined
              }
            >
              <span
                className={styles.grip}
                aria-hidden="true"
                onPointerDown={(event) => start(event, index)}
              >
                <GripIcon />
              </span>
              {lead && <span className={styles.lead}>{lead}</span>}
              <span className={styles.name}>{name}</span>
              <IconButton
                label={t.order.up(name)}
                disabled={index === 0}
                onClick={() => {
                  refocus.current = { id, up: true }
                  move(index, index - 1)
                }}
              >
                <ArrowUpIcon />
              </IconButton>
              <IconButton
                label={t.order.down(name)}
                disabled={index === items.length - 1}
                onClick={() => {
                  refocus.current = { id, up: false }
                  move(index, index + 1)
                }}
              >
                <ArrowDownIcon />
              </IconButton>
            </div>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">
        {said}
      </p>
    </>
  )
}

/** What scrolls around the list: a sheet's body, or the page. */
function scrollerOf(element: Element): Element {
  for (let el = element.parentElement; el; el = el.parentElement)
    if (
      el.scrollHeight > el.clientHeight &&
      /auto|scroll/.test(getComputedStyle(el).overflowY)
    )
      return el
  return document.scrollingElement ?? document.documentElement
}
