export function createActivityValueSaver<T>(
  initial: T,
  save: (value: T) => Promise<unknown>
) {
  let saved = initial
  let queue = Promise.resolve()

  return (value: T): Promise<void> => {
    const attempt = queue.then(async () => {
      if (value === saved) return
      await save(value)
      saved = value
    })
    queue = attempt.catch(() => undefined)
    return attempt
  }
}
