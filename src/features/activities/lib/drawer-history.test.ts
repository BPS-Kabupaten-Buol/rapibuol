import { createMemoryHistory } from '@tanstack/react-router'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openActivityDrawerHistory } from './drawer-history.ts'

test('Back closes the drawer on the same URL, then returns to the previous page', () => {
  const history = createMemoryHistory({
    initialEntries: ['/dashboard', '/activities?month=11#list'],
  })
  let closed = 0
  const dispose = openActivityDrawerHistory(history, () => closed++)
  history.back()
  assert.equal(closed, 1)
  assert.equal(history.location.href, '/activities?month=11#list')
  dispose()
  history.back()
  assert.equal(history.location.href, '/dashboard')
  assert.equal(closed, 1)
})

test('manual close removes its entry and repeated openings do not add extra Back steps', () => {
  const history = createMemoryHistory({
    initialEntries: ['/dashboard', '/activities'],
  })
  for (let index = 0; index < 5; index++) {
    const dispose = openActivityDrawerHistory(history, () =>
      assert.fail('manual close called onBack')
    )
    dispose()
    assert.equal(history.location.href, '/activities')
  }
  history.back()
  assert.equal(history.location.href, '/dashboard')
})

test('direct entry still has a Back step to dismiss the drawer', () => {
  const history = createMemoryHistory({ initialEntries: ['/board'] })
  let closed = false
  const dispose = openActivityDrawerHistory(history, () => {
    closed = true
  })
  history.back()
  assert(closed)
  assert.equal(history.location.href, '/board')
  dispose()
  assert.equal(history.location.state.__TSR_index, 0)
})

test('cleanup after normal navigation does not undo that navigation', () => {
  const history = createMemoryHistory({ initialEntries: ['/activities'] })
  const dispose = openActivityDrawerHistory(history, () => {})
  history.push('/calendar')
  dispose()
  assert.equal(history.location.href, '/calendar')
})
