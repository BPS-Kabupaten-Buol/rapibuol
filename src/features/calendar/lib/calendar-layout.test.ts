import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '@/features/activities/data/schema'
import { buildCalendarWeeks, buildMonthWeeks } from './build-month-weeks.ts'
import { getCalendarLayout } from './calendar-layout.ts'

test('calendar rows fit the available height and show up to two activities with an overflow row', () => {
  for (const width of [304, 374, 600, 1000, 1600]) {
    for (const height of [0, 150, 400, 640, 1000]) {
      for (const weeks of [1, 4, 5, 6]) {
        const layout = getCalendarLayout(width, height, weeks)
        assert(layout.rowMinHeight >= 0)
        assert(
          Math.abs(
            layout.rowMinHeight * weeks + layout.weekdayHeight - height
          ) < 0.001
        )
        assert(layout.maxLanes >= 0 && layout.maxLanes <= 2)
        if (layout.maxLanes)
          assert(
            layout.dayHeaderHeight +
              (layout.maxLanes + 1) * layout.laneHeight <=
              layout.rowMinHeight
          )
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

test('calendar displays at most two activities per date and counts the remaining activities', () => {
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
  assert.equal(week.bars.length, 2)
  assert.deepEqual(week.overflow, [{ col: 0, count: 18 }])
  assert.equal(week.laneCount, 2)
  assert.equal(
    week.bars.filter((bar) => bar.startCol <= 1 && bar.endCol >= 1).length,
    1
  )
  const exactlyTwo = buildMonthWeeks(
    new Date(2026, 10, 1),
    activities.slice(0, 2)
  ).find((week) =>
    week.days.some((day) => day.getDate() === 16 && day.getMonth() === 10)
  )!
  assert.equal(exactlyTwo.bars.length, 2)
  assert.equal(exactlyTwo.overflow.length, 0)
})

test('sticky ranges form one continuous bar, share lanes, and count overflow per covered date', () => {
  const days = Array.from(
    { length: 7 },
    (_, day) => new Date(2026, 10, 16 + day)
  )
  const activities = [
    { id: 1, date: '2026-11-16', end_date: '2026-11-18' },
    { id: 2, date: '2026-11-17', end_date: '2026-11-20' },
    { id: 3, date: '2026-11-18', end_date: '2026-11-19' },
    { id: 4, date: '2026-11-21', end_date: null },
  ] as Activity[]
  const [week] = buildCalendarWeeks([days], activities)
  assert.deepEqual(
    week.bars.map((bar) => [
      bar.activity.id,
      bar.startCol,
      bar.endCol,
      bar.lane,
    ]),
    [
      [1, 0, 2, 0],
      [2, 1, 4, 1],
      [4, 5, 5, 0],
    ]
  )
  assert.deepEqual(week.overflow, [
    { col: 2, count: 1 },
    { col: 3, count: 1 },
  ])
  for (const bar of week.bars) {
    for (const other of week.bars) {
      if (bar === other || bar.lane !== other.lane) continue
      assert(bar.endCol < other.startCol || other.endCol < bar.startCol)
    }
  }
})

test('sticky bars clip only to the visible period, including single-day and month boundaries', () => {
  const days = Array.from(
    { length: 7 },
    (_, day) => new Date(2026, 10, 30 + day)
  )
  const activity = {
    id: 1,
    date: '2026-11-28',
    end_date: '2026-12-08',
  } as Activity
  for (const visible of [days, [days[2]]]) {
    const [week] = buildCalendarWeeks([visible], [activity])
    assert.equal(week.bars.length, 1)
    const [bar] = week.bars
    assert.equal(bar.startCol, 0)
    assert.equal(bar.endCol, visible.length - 1)
    assert.equal(bar.continuesBefore, true)
    assert.equal(bar.continuesAfter, true)
  }
  assert.deepEqual(buildCalendarWeeks([[]], [activity]), [])
})

test('day-view anchors with the current clock still include sticky activities on that date', () => {
  const [day] = buildCalendarWeeks(
    [[new Date(2026, 10, 16, 15, 42)]],
    [{ id: 1, date: '2026-11-16', end_date: null } as Activity]
  )
  assert.equal(day.bars.length, 1)
  assert.equal(day.bars[0].startCol, 0)
  assert.equal(day.bars[0].endCol, 0)
  assert.equal(day.bars[0].continuesBefore, false)
  assert.equal(day.bars[0].continuesAfter, false)
})
