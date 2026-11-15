import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSidebarSwipe } from './sidebar-swipe.ts'

test('opens only for a deliberate left swipe, not scrolling, tapping, or dragging slowly', () => {
  const start = { x: 280, y: 250, time: 100 }
  assert(isSidebarSwipe(start, { x: 120, y: 260, time: 350 }))
  assert(!isSidebarSwipe(start, { x: 340, y: 250, time: 350 }))
  assert(!isSidebarSwipe(start, { x: 270, y: 255, time: 350 }))
  assert(!isSidebarSwipe(start, { x: 120, y: 400, time: 350 }))
  assert(!isSidebarSwipe(start, { x: 120, y: 250, time: 900 }))
})
