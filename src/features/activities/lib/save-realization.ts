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
  let saved = initial
  let queue = Promise.resolve()
  return (value: number): Promise<void> => {
    const attempt = queue.then(async () => {
      if (!Number.isFinite(value) || value < 0)
        throw new Error('Realisasi tidak valid')
      if (value === saved) return
      await save(value)
      saved = value
    })
    // Kegagalan satu request tidak menghalangi perubahan atau percobaan berikutnya.
    queue = attempt.catch(() => undefined)
    return attempt
  }
}
