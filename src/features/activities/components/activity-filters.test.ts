import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesActivityFilters } from './activity-filters.ts'

test('RK presence combines with aggregate and granular sync filters', () => {
  const id = 'a-plan-id'
  for (const status of ['pending', 'failed', 'changed', 'uncertain'] as const) {
    assert(matchesActivityFilters(id, status, 'linked', 'unsynced'))
    assert(!matchesActivityFilters(id, status, 'all', 'synced'))
    assert(!matchesActivityFilters(id, status, 'unlinked', 'unsynced'))
  }
  assert(matchesActivityFilters(null, 'failed', 'unlinked', 'failed'))
  assert(!matchesActivityFilters(null, 'changed', 'unlinked', 'failed'))
  assert(matchesActivityFilters(undefined, 'pending', 'unlinked', 'unsynced'))
  assert(!matchesActivityFilters(id, 'synced', 'linked', 'unsynced'))
  assert(matchesActivityFilters(id, 'synced', 'linked', 'synced'))
})

test('unknown sync status is only shown when sync filtering is off', () => {
  for (const filter of ['synced', 'unsynced', 'pending'] as const) {
    assert(!matchesActivityFilters(null, undefined, 'unlinked', filter))
  }
  assert(matchesActivityFilters(null, undefined, 'unlinked', 'all'))
})
