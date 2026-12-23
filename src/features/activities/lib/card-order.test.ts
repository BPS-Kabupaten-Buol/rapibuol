import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareCards, moveActivityCard, type CardOrder } from './card-order.ts'

const cards = [
  { id: 4, date: '2026-12-21', description: 'rapat 2' },
  { id: 1, date: '2026-12-22', description: 'Survei' },
  { id: 2, date: '2026-12-21', description: 'Rapat 10' },
  { id: 3, date: '2026-12-21', description: 'Rapat 2' },
]
const newest: CardOrder = { sort: 'newest', ids: [] }

function sorted(order: CardOrder, data = cards) {
  return [...data].sort(compareCards(order)).map(({ id }) => id)
}

test('date and Indonesian name order keep stable IDs on ties after edits', () => {
  const edited = [...cards].reverse().map((card) => ({
    ...card,
    is_done: card.id === 2,
    updated_at: card.id === 2 ? '2026-12-22T17:00:00Z' : null,
  }))
  assert.deepEqual(sorted(newest, edited), [1, 2, 3, 4])
  assert.deepEqual(sorted({ sort: 'oldest', ids: [] }), [2, 3, 4, 1])
  assert.deepEqual(sorted({ sort: 'az', ids: [] }, edited), [3, 4, 2, 1])
  assert.deepEqual(sorted({ sort: 'za', ids: [] }), [1, 2, 3, 4])
})

test('drag from name order preserves hidden slots and other pages', () => {
  const order: CardOrder = { sort: 'az', ids: [1, 2] }
  const ids = moveActivityCard(cards, order, [4, 1], 4, null)
  assert.ok(ids)
  assert.deepEqual(ids, [3, 1, 2, 4])
  assert.deepEqual(
    moveActivityCard(cards, { sort: 'manual', ids }, [1, 4], 4, 1),
    [3, 4, 2, 1]
  )
  assert.deepEqual(
    cards.map(({ id }) => id),
    [4, 1, 2, 3]
  )
})

test('manual order survives edits, deleted cards and new cards', () => {
  const edited = cards.map((card) =>
    card.id === 4 ? { ...card, date: '2025-01-01', description: 'Z' } : card
  )
  assert.deepEqual(
    sorted({ sort: 'manual', ids: [4, 99, 3] }, edited),
    [4, 3, 1, 2]
  )
})

test('unchanged or stale drops do not switch to manual order', () => {
  const page = [2, 3]
  assert.equal(moveActivityCard(cards, newest, page, 2, 2), null)
  assert.equal(moveActivityCard(cards, newest, page, 2, 3), null)
  assert.equal(moveActivityCard(cards, newest, page, 3, null), null)
  assert.equal(moveActivityCard(cards, newest, page, 2, 4), null)
  assert.equal(moveActivityCard(cards, newest, page, 1, 3), null)
})
