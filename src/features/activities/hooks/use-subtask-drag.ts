import { useEffect, useRef, useState, type PointerEvent } from 'react'

const DRAG_THRESHOLD = 5
const SCROLL_EDGE = 36

type SubtaskMove = { id: number; beforeId: number | null }

export function useSubtaskDrag({
  beforeHiddenId,
  onMove,
}: {
  beforeHiddenId: number | null
  onMove: (move: SubtaskMove) => void
}) {
  const listRef = useRef<HTMLUListElement>(null)
  const pointer = useRef<{
    id: number
    pointerId: number
    startY: number
    x: number
    y: number
    viewport: HTMLElement
    active: boolean
  } | null>(null)
  const frame = useRef(0)
  const [drag, setDrag] = useState<{
    id: number
    target: SubtaskMove | null
  } | null>(null)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function getDropTarget() {
    const list = listRef.current
    const current = pointer.current
    if (!list || !current?.active) return null

    const viewport = current.viewport.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    if (
      current.x < bounds.left - 16 ||
      current.x > bounds.right + 16 ||
      current.y < viewport.top ||
      current.y > viewport.bottom
    )
      return null

    const before = Array.from(list.children).find((row) => {
      const rect = row.getBoundingClientRect()
      return current.y < rect.top + rect.height / 2
    }) as HTMLElement | undefined

    return {
      id: current.id,
      beforeId: before ? Number(before.dataset.subtaskId) : beforeHiddenId,
    }
  }

  function updateDrag() {
    const current = pointer.current
    if (!current?.active || !listRef.current) return

    const target = getDropTarget()
    if (target) {
      const viewport = current.viewport.getBoundingClientRect()
      const bounds = listRef.current.getBoundingClientRect()
      if (current.y < viewport.top + SCROLL_EDGE && bounds.top < viewport.top) {
        current.viewport.scrollTop -= 8
      } else if (
        current.y > viewport.bottom - SCROLL_EDGE &&
        bounds.bottom > viewport.bottom
      ) {
        current.viewport.scrollTop += 8
      }
    }

    const next = getDropTarget()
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
    if (!viewport) return

    pointer.current = {
      id,
      pointerId: event.pointerId,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      viewport,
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

  return { listRef, drag, start, move, finish }
}
