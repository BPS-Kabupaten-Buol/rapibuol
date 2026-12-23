import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'

const DRAG_THRESHOLD = 5
const SCROLL_EDGE = 36

export type ActivityMove = {
  id: number
  beforeId: number | null
  restoreFocus?: boolean
}

export function useActivityDrag({
  beforeHiddenId = null,
  idAt,
  onMove,
}: {
  beforeHiddenId?: number | null
  idAt: (index: number) => number | undefined
  onMove: (move: ActivityMove) => void
}) {
  const listRef = useRef<HTMLUListElement>(null)
  const pointer = useRef<{
    id: number
    pointerId: number
    startY: number
    x: number
    y: number
    viewport: HTMLElement | null
    header: HTMLElement | null
    active: boolean
  } | null>(null)
  const frame = useRef(0)
  const [drag, setDrag] = useState<{
    id: number
    target: ActivityMove | null
  } | null>(null)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function getDropTarget(scroll = false) {
    const list = listRef.current
    const current = pointer.current
    if (!list || !current?.active) return null

    const viewport = current.viewport?.getBoundingClientRect()
    const top =
      viewport?.top ?? current.header?.getBoundingClientRect().bottom ?? 0
    const bottom = viewport?.bottom ?? window.innerHeight
    const bounds = list.getBoundingClientRect()
    if (
      current.x < bounds.left - 16 ||
      current.x > bounds.right + 16 ||
      current.y < top ||
      current.y > bottom
    )
      return null

    if (scroll) {
      const container = current.viewport ?? window
      if (current.y < top + SCROLL_EDGE && bounds.top < top) {
        container.scrollBy(0, -8)
      } else if (current.y > bottom - SCROLL_EDGE && bounds.bottom > bottom) {
        container.scrollBy(0, 8)
      }
    }

    for (const row of list.children) {
      const id = row.getAttribute('data-activity-id')
      if (!id) continue
      const rect = row.getBoundingClientRect()
      if (current.y < rect.top + rect.height / 2)
        return { id: current.id, beforeId: Number(id) }
    }
    return { id: current.id, beforeId: beforeHiddenId }
  }

  function updateDrag() {
    const current = pointer.current
    if (!current?.active || !listRef.current) return

    const next = getDropTarget(true)
    setDrag((previous) =>
      previous && previous.target?.beforeId === next?.beforeId
        ? previous
        : { id: current.id, target: next }
    )
    frame.current = requestAnimationFrame(updateDrag)
  }

  function start(event: PointerEvent<HTMLButtonElement>, id: number) {
    if (!event.isPrimary || event.button !== 0) return
    const viewport = listRef.current?.closest<HTMLElement>(
      '[data-activity-scroll]'
    )

    pointer.current = {
      id,
      pointerId: event.pointerId,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      viewport: viewport ?? null,
      header: viewport
        ? null
        : document.querySelector<HTMLElement>('[data-slot="app-header"]'),
      active: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = pointer.current
    if (current?.pointerId !== event.pointerId) return

    current.x = event.clientX
    current.y = event.clientY
    if (
      !current.active &&
      Math.abs(current.y - current.startY) >= DRAG_THRESHOLD
    ) {
      current.active = true
      frame.current = requestAnimationFrame(updateDrag)
    }
  }

  function finish(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const current = pointer.current
    if (current?.pointerId !== event.pointerId) return

    if (commit) {
      current.x = event.clientX
      current.y = event.clientY
    }
    const target = commit && getDropTarget()
    pointer.current = null
    cancelAnimationFrame(frame.current)
    setDrag(null)
    if (target) onMove(target)
  }

  function focusHandle(id: number) {
    requestAnimationFrame(() => {
      const handle = listRef.current?.querySelector<HTMLButtonElement>(
        `[data-activity-id="${id}"] [data-reorder-handle]`
      )
      handle?.focus()
      handle?.scrollIntoView({ block: 'nearest' })
    })
  }

  function handleProps(id: number, index: number, enabled = true) {
    return {
      'aria-keyshortcuts': 'ArrowUp ArrowDown',
      'aria-disabled': !enabled,
      title: 'Seret atau tekan panah atas dan bawah untuk mengubah urutan',
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (enabled) start(event, id)
      },
      onPointerMove: move,
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) =>
        finish(event, true),
      onPointerCancel: (event: PointerEvent<HTMLButtonElement>) =>
        finish(event, false),
      onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) =>
        finish(event, false),
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (!enabled || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown'))
          return
        const up = event.key === 'ArrowUp'
        const neighbor = idAt(up ? index - 1 : index + 1)
        if (neighbor === undefined) return
        event.preventDefault()
        onMove({
          id,
          beforeId: up ? neighbor : (idAt(index + 2) ?? beforeHiddenId),
          restoreFocus: true,
        })
      },
    }
  }

  return { listRef, drag, handleProps, focusHandle }
}
