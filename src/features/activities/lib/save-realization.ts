import { createActivityValueSaver } from './save-activity-value.ts'

export function parseRealization(value: string): number | null {
  if (value.trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

export function stepRealization(value: string, direction: -1 | 1): number {
  return Math.max(0, (parseRealization(value) ?? 0) + direction)
}

export function createRealizationSaver(
  initial: number,
  save: (value: number) => Promise<unknown>
) {
  const saveValue = createActivityValueSaver(initial, save)
  return (value: number): Promise<void> => {
    if (!Number.isFinite(value) || value < 0)
      return Promise.reject(new Error('Realisasi tidak valid'))
    return saveValue(value)
  }
}
