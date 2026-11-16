import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getCalendarEventWindow, toUtcStamp } from './calendar-event.ts'

const event = {
  title: 'Kegiatan rentang tanggal',
  date: '2026-11-16',
  endDate: '2026-11-18',
}
const stamp = (day: number, hour = 0, minute = 0) =>
  toUtcStamp(new Date(2026, 10, day, hour, minute))

test('calendar exports anchor each clock to its date-range endpoint', () => {
  for (const [startTime, endTime, start, end] of [
    ['08:00', '17:00', stamp(16, 8), stamp(18, 17)],
    ['08:00', null, stamp(16, 8), stamp(19)],
    [null, '17:00', stamp(16), stamp(18, 17)],
    [null, '00:00', stamp(16), stamp(18)],
  ]) {
    assert.deepEqual(getCalendarEventWindow({ ...event, startTime, endTime }), {
      kind: 'timed',
      start,
      end,
    })
  }
})

test('untimed ranges stay all-day and single-date exports retain their default duration', () => {
  assert.deepEqual(getCalendarEventWindow(event), {
    kind: 'allDay',
    start: '20261116',
    end: '20261119',
  })
  assert.deepEqual(
    getCalendarEventWindow({ ...event, endDate: null, startTime: '08:30' }),
    { kind: 'timed', start: stamp(16, 8, 30), end: stamp(16, 9, 30) }
  )
  assert.equal(getCalendarEventWindow({ ...event, date: 'invalid' }), null)
  assert.deepEqual(
    getCalendarEventWindow({ ...event, endDate: null, endTime: '00:30' }),
    { kind: 'timed', start: stamp(15, 23, 30), end: stamp(16, 0, 30) }
  )
})
