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
  assert.equal(history.location.state.activityDrawer, true)
  assert.equal(
    (history.location.state as { __hashScrollIntoViewOptions?: boolean })
      .__hashScrollIntoViewOptions,
    false
  )
  history.back()
  assert.equal(closed, 1)
  assert.equal(history.location.href, '/activities?month=11#list')
  assert.equal(history.location.state.activityDrawer, undefined)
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

test('same-page replacements during autosave keep the drawer open until Back', () => {
  const history = createMemoryHistory({
    initialEntries: ['/dashboard', '/activities?page=2'],
  })
  let closed = 0
  const dispose = openActivityDrawerHistory(history, () => closed++)
  const originalKey = history.location.state.__TSR_key
  history.replace('/activities?page=2', { ...history.location.state })
  history.replace('/activities', { ...history.location.state })
  assert.notEqual(history.location.state.__TSR_key, originalKey)
  assert.equal(closed, 0)
  history.back()
  assert.equal(closed, 1)
  assert.equal(history.location.href, '/activities?page=2')
  dispose()
  history.back()
  assert.equal(history.location.href, '/dashboard')
})

test('manual close after replacement removes the drawer entry', () => {
  const history = createMemoryHistory({ initialEntries: ['/activities'] })
  const dispose = openActivityDrawerHistory(history, () =>
    assert.fail('autosave or manual close dismissed the drawer via history')
  )
  history.replace('/activities?filter=rapat')
  dispose()
  assert.equal(history.location.state.__TSR_index, 0)
  assert.equal(history.location.href, '/activities')
})

test('replacement with a different route closes the drawer without undoing navigation', () => {
  const history = createMemoryHistory({ initialEntries: ['/activities'] })
  let closed = 0
  const dispose = openActivityDrawerHistory(history, () => closed++)
  history.replace('/calendar')
  assert.equal(closed, 1)
  dispose()
  assert.equal(history.location.href, '/calendar')
})
