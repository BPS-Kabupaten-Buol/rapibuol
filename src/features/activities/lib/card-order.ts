import { z } from 'zod'
import { moveBoardCard } from '../../board/lib/card-order.ts'
import type { Activity } from '../data/schema'

const cardOrder = z.object({
  sort: z.enum(['newest', 'oldest', 'az', 'za', 'manual']),
  ids: z.array(z.int().positive()),
})
export type CardOrder = z.infer<typeof cardOrder>

export function readCardOrder(key: string | null): CardOrder {
  if (key) {
    try {
      const value = localStorage.getItem(key)
      if (value) return cardOrder.parse(JSON.parse(value))
    } catch {
      // Penyimpanan tidak tersedia atau urutan lama tidak valid.
    }
  }
  return { sort: 'newest', ids: [] }
}

const names = new Intl.Collator('id', { numeric: true, sensitivity: 'base' })
type Card = Pick<Activity, 'id' | 'date' | 'description'>

export function compareCards({ sort, ids }: CardOrder) {
  const rank = sort === 'manual' ? new Map(ids.map((id, i) => [id, i])) : null
  return (a: Card, b: Card) => {
    if (rank) {
      const first = rank.get(a.id) ?? Infinity
      const second = rank.get(b.id) ?? Infinity
      if (first !== second) return first - second
    }
    const result =
      sort === 'az' || sort === 'za'
        ? names.compare(a.description, b.description)
        : a.date.localeCompare(b.date)
    return (
      (sort === 'oldest' || sort === 'az' ? result : -result) || a.id - b.id
    )
  }
}

// Hanya isi ulang slot di halaman ini; filter dan halaman lain tetap di tempat.
export function moveActivityCard(
  data: readonly Card[],
  order: CardOrder,
  page: number[],
  id: number,
  beforeId: number | null
) {
  const index = page.indexOf(id)
  if (
    index < 0 ||
    beforeId === id ||
    beforeId === (page[index + 1] ?? null) ||
    (beforeId !== null && !page.includes(beforeId))
  )
    return null

  const moved = moveBoardCard(page, id, beforeId)
  const visible = new Set(page)
  let i = 0
  return [...data]
    .sort(compareCards(order))
    .map((card) => (visible.has(card.id) ? moved[i++] : card.id))
}
