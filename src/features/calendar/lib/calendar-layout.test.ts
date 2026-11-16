import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '@/features/activities/data/schema'
import { buildMonthWeeks } from './build-month-weeks.ts'
import { getCalendarLayout } from './calendar-layout.ts'

test('calendar rows fill the available viewport while retaining a readable minimum height', () => {
  for (const width of [304, 374, 600, 1000, 1600]) {
    for (const height of [0, 150, 400, 640, 1000]) {
      for (const weeks of [1, 4, 5, 6]) {
        const layout = getCalendarLayout(width, height, weeks)
        assert(layout.rowMinHeight >= (layout.compact ? 112 : 128))
        assert(layout.rowMinHeight * weeks + layout.weekdayHeight >= height)
      }
    }
  }
  assert(
    getCalendarLayout(374, 640, 1).rowMinHeight >
      getCalendarLayout(374, 640, 6).rowMinHeight
  )
})

test('additional lanes display more activities and keep overflow counts accurate per date', () => {
  const activities = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    description: `Aktivitas ${index + 1}`,
    date: '2026-11-16',
    end_date: null,
    start_time: null,
  })) as Activity[]
  for (const capacity of [0, 1, 3, 4, 5, 8]) {
    const week = buildMonthWeeks(
      new Date(2026, 10, 1),
      activities,
      capacity
    ).find((week) =>
      week.days.some((day) => day.getDate() === 16 && day.getMonth() === 10)
    )!
    assert.equal(week.bars.length, capacity)
    assert.equal(
      week.overflow.find((note) => note.col === 0)?.count ?? 0,
      8 - capacity
    )
    assert(week.bars.every((bar) => bar.lane < capacity))
  }
})

test('calendar displays at most four activities per date and counts the remaining activities', () => {
  const activities = Array.from({ length: 20 }, (_, index) => ({
    id: index + 1,
    description: `Aktivitas ${index + 1}`,
    date: '2026-11-16',
    end_date: index === 0 ? '2026-11-20' : null,
    start_time: null,
  })) as Activity[]
  const week = buildMonthWeeks(new Date(2026, 10, 1), activities).find((week) =>
    week.days.some((day) => day.getDate() === 16 && day.getMonth() === 10)
  )!
  assert.equal(week.bars.length, 4)
  assert.deepEqual(week.overflow, [{ col: 0, count: 16 }])
  assert.equal(week.laneCount, 4)
  assert.equal(
    week.bars.filter((bar) => bar.startCol <= 1 && bar.endCol >= 1).length,
    1
  )
  const exactlyFour = buildMonthWeeks(
    new Date(2026, 10, 1),
    activities.slice(0, 4)
  ).find((week) =>
    week.days.some((day) => day.getDate() === 16 && day.getMonth() === 10)
  )!
  assert.equal(exactlyFour.bars.length, 4)
  assert.equal(exactlyFour.overflow.length, 0)
})
