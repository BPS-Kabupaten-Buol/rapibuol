export async function checkPWAUpdate(
  registration: ServiceWorkerRegistration
): Promise<boolean> {
  const previousWorker = registration.active
  await registration.update()

  const worker = registration.installing
  if (worker) {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timeout)
        worker.removeEventListener('statechange', onStateChange)
      }
      const onStateChange = () => {
        if (['installed', 'activating', 'activated'].includes(worker.state)) {
          cleanup()
          resolve()
        } else if (worker.state === 'redundant') {
          cleanup()
          reject(new Error('Pembaruan gagal dipasang. Coba lagi.'))
        }
      }
      const timeout = setTimeout(() => {
        cleanup()
        reject(new Error('Pemeriksaan terlalu lama. Coba lagi.'))
      }, 30_000)
      worker.addEventListener('statechange', onStateChange)
      onStateChange()
    })
  }

  return Boolean(
    worker || registration.waiting || registration.active !== previousWorker
  )
}
