import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatActivitySchedule, formatActivityTime } from './activity-time.ts'

const activity = {
  date: '2026-11-16',
  end_date: null as string | null,
  start_time: '08:00:00' as string | null,
  end_time: '09:00:00' as string | null,
}

test('one-date schedules pair the date with its time range', () => {
  assert.equal(
    formatActivitySchedule(activity),
    'Senin, 16 Nov 2026 · 08:00–09:00'
  )
  assert.equal(
    formatActivitySchedule({ ...activity, end_date: activity.date }),
    formatActivitySchedule(activity)
  )
})

test('range schedules pair each time only with its corresponding date', () => {
  const range = { ...activity, end_date: '2026-11-18', end_time: '17:00' }
  assert.equal(
    formatActivitySchedule(range),
    '16 Nov 2026, 08:00 – 18 Nov 2026, 17:00'
  )
  assert.equal(
    formatActivitySchedule({ ...range, end_time: null }),
    '16 Nov 2026, 08:00 – 18 Nov 2026'
  )
  assert.equal(
    formatActivitySchedule({ ...range, start_time: null }),
    '16 Nov 2026 – 18 Nov 2026, 17:00'
  )
})

test('one-clock labels identify the supplied endpoint without inventing a stored clock', () => {
  assert.equal(
    formatActivitySchedule({ ...activity, end_time: null }),
    'Senin, 16 Nov 2026 · Mulai 08:00'
  )
  assert.equal(
    formatActivitySchedule({ ...activity, start_time: null }),
    'Senin, 16 Nov 2026 · Selesai 09:00'
  )
  assert.equal(formatActivityTime(null, '17:00:00'), 'Selesai 17:00')
  assert.equal(formatActivityTime(null, null), null)
})

test('untimed schedules omit placeholders and invalid or reversed dates remain readable', () => {
  const untimed = { ...activity, start_time: null, end_time: null }
  assert.equal(formatActivitySchedule(untimed), 'Senin, 16 Nov 2026')
  assert.equal(
    formatActivitySchedule({ ...untimed, end_date: '2026-11-18' }),
    '16 Nov 2026 – 18 Nov 2026'
  )
  assert.equal(
    formatActivitySchedule({ ...untimed, end_date: '2026-11-15' }),
    'Senin, 16 Nov 2026'
  )
  assert.equal(
    formatActivitySchedule({ ...untimed, date: 'invalid' }),
    'invalid'
  )
})
