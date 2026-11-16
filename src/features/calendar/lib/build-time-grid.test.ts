import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import {
  buildTimeGridDays,
  formatGridTime,
  getTimeGridScrollTop,
} from './build-time-grid.ts'

const monday = new Date(2026, 10, 16)
const tuesday = new Date(2026, 10, 17)
function activity(
  id: number,
  start: string | null,
  end: string | null,
  endDate: string | null = null
): Activity {
  return {
    id,
    description: `Aktivitas ${id}`,
    date: '2026-11-16',
    end_date: endDate,
    start_time: start,
    end_time: end,
  } as Activity
}

test('time grid accepts one-clock activities and keeps absent or invalid clocks sticky', () => {
  const rows = [
    activity(1, null, null),
    activity(2, '08:00', null),
    activity(3, null, '09:00'),
    activity(4, '09:00', '08:00'),
    activity(5, '25:00', '26:00'),
    activity(6, '08:00:99', '09:00'),
    activity(7, '08:30:00', '09:45:00'),
  ]
  const [day] = buildTimeGridDays([monday], rows)
  assert.equal(day.allDay.length, 4)
  assert.equal(day.timed.length, 3)
  const complete = day.timed.find((segment) => segment.activity.id === 7)!
  assert.equal(complete.startMinute, 510)
  assert.equal(complete.endMinute, 585)
  for (const segment of day.timed.filter(
    (segment) => segment.activity.id !== 7
  )) {
    assert.equal(segment.startMinute, 480)
    assert.equal(segment.endMinute, 540)
  }
  assert.equal(formatGridTime(1440), '24:00')
  assert.equal(formatGridTime(510), '08:30')
})

test('cross-day activities appear only in the sticky section, including continuation days', () => {
  const overnight = activity(1, '22:00', '02:00', '2026-11-17')
  const result = buildTimeGridDays([monday, tuesday], [overnight])
  assert.deepEqual(
    result.map((day) => day.allDay.map((event) => event.id)),
    [[1], [1]]
  )
  assert(result.every((day) => day.timed.length === 0))
  assert.equal(buildTimeGridDays([tuesday], [overnight])[0].allDay[0].id, 1)
  const midnightEnd = activity(2, '23:00', '00:00', '2026-11-17')
  assert.equal(buildTimeGridDays([tuesday], [midnightEnd])[0].allDay.length, 1)
  assert.equal(buildTimeGridDays([tuesday], [midnightEnd])[0].timed.length, 0)
  assert.equal(
    buildTimeGridDays([monday], [activity(3, '23:00', '24:00')])[0].timed[0]
      .endMinute,
    1440
  )
})

test('date ranges with both or neither clock remain sticky without timed duplicates', () => {
  const days = [monday, tuesday, new Date(2026, 10, 18)]
  const cases: Array<[string | null, string | null]> = [
    ['08:00', '17:00'],
    [null, null],
  ]
  for (const [start, end] of cases) {
    const row = activity(1, start, end, '2026-11-18')
    const result = buildTimeGridDays(days, [row])
    assert.deepEqual(
      result.map((day) => day.allDay.map((event) => event.id)),
      [[1], [1], [1]]
    )
    assert(result.every((day) => day.timed.length === 0))
  }
  const [singleDate] = buildTimeGridDays(
    [monday],
    [activity(2, '08:00', '09:00', '2026-11-16')]
  )
  assert.equal(singleDate.timed.length, 1)
  assert.equal(singleDate.allDay.length, 0)
})

test('partial date ranges stay sticky while explicit single-date partial clocks use one-hour slots', () => {
  const days = [monday, tuesday, new Date(2026, 10, 18)]
  const result = buildTimeGridDays(days, [
    activity(1, '08:00', null, '2026-11-18'),
    activity(2, null, '17:00', '2026-11-18'),
  ])
  assert.deepEqual(
    result.map((day) => day.allDay.map((activity) => activity.id)),
    [
      [1, 2],
      [1, 2],
      [1, 2],
    ]
  )
  assert(result.every((day) => day.timed.length === 0))
  const [singleDate] = buildTimeGridDays(
    [monday],
    [activity(3, '08:00', null, '2026-11-16')]
  )
  assert.equal(singleDate.allDay.length, 0)
  assert.equal(singleDate.timed[0].startMinute, 480)
  assert.equal(singleDate.timed[0].endMinute, 540)
})

test('inferred one-hour slots cross midnight without losing duration', () => {
  const rows = [
    activity(1, '23:30', null),
    { ...activity(2, null, '00:30'), date: '2026-11-17' },
  ]
  for (const row of rows) {
    const result = buildTimeGridDays([monday, tuesday], [row])
    assert.deepEqual(
      result.map((day) => day.timed.map((s) => [s.startMinute, s.endMinute])),
      [[[1410, 1440]], [[0, 30]]]
    )
    assert(result.every((day) => day.allDay.length === 0))
  }
  const [endOfDay] = buildTimeGridDays([monday], [activity(3, null, '24:00')])
  assert.equal(endOfDay.timed[0].startMinute, 1380)
  assert.equal(endOfDay.timed[0].endMinute, 1440)
})

test('invalid clocks never occupy timed slots', () => {
  const invalid = [
    activity(2, '25:00', null, '2026-11-17'),
    activity(3, null, '25:00', '2026-11-17'),
    activity(4, '24:00', null, '2026-11-17'),
  ]
  const [day] = buildTimeGridDays([monday], invalid)
  assert.equal(day.allDay.length, 3)
  assert.equal(day.timed.length, 0)
})

test('overlaps share lanes, adjacent events reuse lanes, and separate clusters regain full width', () => {
  const rows = [
    activity(1, '09:00', '10:00'),
    activity(2, '09:30', '11:00'),
    activity(3, '10:00', '10:30'),
    activity(4, '14:00', '15:00'),
  ]
  const events = buildTimeGridDays([monday], rows)[0].timed
  assert.deepEqual(
    events.map((event) => [event.column, event.columns]),
    [
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ]
  )
  assert.deepEqual(
    rows.map((row) => row.id),
    [1, 2, 3, 4]
  )
  for (const left of events)
    for (const right of events) {
      if (left === right || left.column !== right.column) continue
      assert(
        left.bottomMinute <= right.topMinute ||
          right.bottomMinute <= left.topMinute
      )
    }
})

test('short late events stay inside the day and invalid dates do not disappear into timed slots', () => {
  const short = buildTimeGridDays([monday], [activity(1, '23:58', '23:59')])[0]
    .timed[0]
  assert.equal(short.startMinute, 1438)
  assert.equal(short.topMinute, 1410)
  assert.equal(short.bottomMinute, 1440)
  const rows = [
    activity(2, '08:00', '09:00', 'bad-date'),
    { ...activity(3, '08:00', '09:00'), date: 'bad-date' },
  ]
  const [day] = buildTimeGridDays([monday], rows)
  assert.equal(day.timed.length, 0)
  assert.equal(day.allDay.length, 1)
  assert.equal(
    buildTimeGridDays(
      [new Date(2027, 0, 20)],
      [activity(4, '08:00', '09:00', '2027-12-01')]
    )[0].timed.length,
    0
  )
})

test('initial clock focus keeps midnight and late hours inside the scrollable section', () => {
  assert.equal(getTimeGridScrollTop(0, 60, 400), 0)
  assert.equal(getTimeGridScrollTop(720, 60, 400), 620)
  assert.equal(getTimeGridScrollTop(1439, 60, 400), 1040)
  for (const minute of [0, 120, 480, 720, 1439]) {
    const top = getTimeGridScrollTop(minute, 48, 500)
    assert(top >= 0 && top <= 24 * 48 - 500)
    assert((minute / 60) * 48 >= top)
    assert((minute / 60) * 48 <= top + 500)
  }
})
