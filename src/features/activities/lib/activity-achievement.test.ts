import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activityQuantitiesSchema } from '../data/schema.ts'
import {
  formatAchievement,
  getAchievementLevel,
  hasReachedActivityTarget,
  getActivityAchievement,
} from './activity-achievement.ts'
import { isMissingColumn } from './schema-column-error.ts'

test('achievement uses actual quantities and retains values above 100 percent', () => {
  assert.equal(getActivityAchievement(10, 4), 40)
  assert.equal(getActivityAchievement(10, 12), 120)
  assert.equal(getActivityAchievement(3, 1), 33.3)
  assert.equal(getActivityAchievement(2.5, 1.25), 50)
  assert.equal(getActivityAchievement(10, undefined), 0)
  assert.equal(getActivityAchievement(10, null), 0)
  assert.equal(getActivityAchievement(10, 0), 0)
  assert.equal(formatAchievement(33.3), '33,3%')
})

test('automatic completion requires an actual positive target reached without percentage rounding', () => {
  assert.equal(hasReachedActivityTarget(10, 10), true)
  assert.equal(hasReachedActivityTarget(10, 12), true)
  assert.equal(hasReachedActivityTarget(100, 99.99), false)
  for (const target of [null, undefined, 0, -1, Infinity, NaN])
    assert.equal(hasReachedActivityTarget(target, 10), false)
  for (const realization of [null, undefined, 0, -1, Infinity, NaN])
    assert.equal(hasReachedActivityTarget(10, realization), false)
})

test('missing, zero, and invalid targets do not produce misleading percentages', () => {
  for (const target of [null, undefined, 0, -1, NaN, Infinity]) {
    assert.equal(getActivityAchievement(target, 5), null)
  }
  for (const actual of [-1, NaN, Infinity]) {
    assert.equal(getActivityAchievement(5, actual), null)
  }
  assert.equal(getActivityAchievement(Number.MIN_VALUE, 10), null)
  assert(Number.isFinite(getActivityAchievement(1, 1e306)))
  assert.equal(formatAchievement(null), '-')
})

test('quantity validation preserves zero and accepts decimals while rejecting negative or non-finite numbers', () => {
  assert.deepEqual(
    activityQuantitiesSchema.parse({ volume: 0, realization: 0 }),
    { volume: 0, realization: 0 }
  )
  assert(
    activityQuantitiesSchema.safeParse({ volume: 2.5, realization: 3.5 })
      .success
  )
  assert(
    activityQuantitiesSchema.safeParse({ volume: null, realization: 0 }).success
  )
  for (const invalid of [-1, Infinity, NaN, '2']) {
    assert.equal(
      activityQuantitiesSchema.safeParse({ volume: invalid, realization: 0 })
        .success,
      false
    )
    assert.equal(
      activityQuantitiesSchema.safeParse({ volume: 1, realization: invalid })
        .success,
      false
    )
  }
})

test('missing-column migration hints identify the actual missing column', () => {
  const error = {
    code: 'PGRST204',
    message:
      "Could not find the 'notes' column of 'activities' in the schema cache",
  }
  assert.equal(isMissingColumn(error, 'notes'), true)
  assert.equal(isMissingColumn(error, 'realization'), false)
  assert.equal(
    isMissingColumn(
      { code: '42703', message: 'column realization does not exist' },
      'realization'
    ),
    true
  )
  assert.equal(
    isMissingColumn(new Error('Network request failed'), 'realization'),
    false
  )
})

test('achievement colors advance from yellow to green at the stated thresholds', () => {
  for (const [percentage, level] of [
    [0, 'yellow'],
    [24.9, 'yellow'],
    [25, 'yellow'],
    [49.9, 'yellow'],
    [50, 'lime'],
    [74.9, 'lime'],
    [75, 'lime'],
    [99.9, 'lime'],
    [100, 'green'],
    [120, 'green'],
  ] as const) {
    assert.equal(getAchievementLevel(percentage), level)
  }
  for (const percentage of [null, -1, NaN, Infinity])
    assert.equal(getAchievementLevel(percentage), null)
})
