import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createRealizationSaver,
  parseRealization,
  stepRealization,
} from './save-realization.ts'

test('realization input accepts zero and fractions, rejects blank or invalid values, and +/- never goes below zero', () => {
  assert.equal(parseRealization('0'), 0)
  assert.equal(parseRealization('1.5'), 1.5)
  for (const input of ['', ' ', '-', '-1', 'NaN', 'Infinity', 'abc'])
    assert.equal(parseRealization(input), null)
  assert.equal(stepRealization('0', -1), 0)
  assert.equal(stepRealization('0.5', -1), 0)
  assert.equal(stepRealization('1.5', 1), 2.5)
  assert.equal(stepRealization('10', 1), 11)
  assert.equal(stepRealization('', 1), 1)
})

test('autosave serializes rapid +/- changes and deduplicates blur/close saves', async () => {
  const calls: number[] = []
  let inFlight = 0
  const save = createRealizationSaver(0, async (value) => {
    inFlight++
    assert.equal(inFlight, 1)
    await new Promise<void>((resolve) => setImmediate(resolve))
    calls.push(value)
    inFlight--
  })
  await Promise.all([save(1), save(2), save(2), save(3), save(3)])
  assert.deepEqual(calls, [1, 2, 3])
})

test('returning to the original value while an older save is pending still persists the latest value', async () => {
  const calls: number[] = []
  let release: () => void = () => {}
  const slow = new Promise<void>((resolve) => {
    release = resolve
  })
  const save = createRealizationSaver(4, async (value) => {
    calls.push(value)
    if (value === 5) await slow
  })
  const first = save(5)
  await new Promise<void>((resolve) => setImmediate(resolve))
  const reverted = save(4)
  assert.deepEqual(calls, [5])
  release()
  await Promise.all([first, reverted])
  assert.deepEqual(calls, [5, 4])
})

test('a failed save leaves the previous value intact and permits retry', async () => {
  const calls: number[] = []
  const save = createRealizationSaver(4, async (value) => {
    calls.push(value)
    if (calls.length === 1) throw new Error('offline')
  })
  await assert.rejects(save(5), /offline/)
  await save(5)
  await save(5)
  await save(4)
  assert.deepEqual(calls, [5, 5, 4])
})

test('autosave rejects invalid quantities before writing and still accepts later valid values', async () => {
  const calls: number[] = []
  const save = createRealizationSaver(0, async (value) => {
    calls.push(value)
  })
  for (const value of [-1, NaN, Infinity])
    await assert.rejects(save(value), /tidak valid/)
  await save(1)
  assert.deepEqual(calls, [1])
})
