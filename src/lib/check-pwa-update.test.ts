import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPWAUpdate } from './check-pwa-update.ts'

function registration() {
  const worker = Object.assign(new EventTarget(), {
    state: 'installing' as ServiceWorkerState,
  })
  const registration = {
    active: {} as ServiceWorker,
    waiting: null as ServiceWorker | null,
    installing: null as ServiceWorker | null,
    update: async () => {},
  }
  return { worker, registration }
}

test('PWA check requests an update and reports no new worker', async () => {
  const fixture = registration()
  let calls = 0
  fixture.registration.update = async () => {
    calls++
  }
  assert.equal(
    await checkPWAUpdate(
      fixture.registration as unknown as ServiceWorkerRegistration
    ),
    false
  )
  assert.equal(calls, 1)
})

test('PWA check detects waiting workers and updates activated during the check', async () => {
  const fixture = registration()
  fixture.registration.waiting = {} as ServiceWorker
  assert.equal(
    await checkPWAUpdate(
      fixture.registration as unknown as ServiceWorkerRegistration
    ),
    true
  )
  fixture.registration.waiting = null
  fixture.registration.update = async () => {
    fixture.registration.active = {} as ServiceWorker
  }
  assert.equal(
    await checkPWAUpdate(
      fixture.registration as unknown as ServiceWorkerRegistration
    ),
    true
  )
})

test('PWA check waits for installation before reporting an available update', async () => {
  const fixture = registration()
  fixture.registration.installing = fixture.worker as unknown as ServiceWorker
  let settled = false
  const result = checkPWAUpdate(
    fixture.registration as unknown as ServiceWorkerRegistration
  ).then((value) => {
    settled = true
    return value
  })
  await new Promise<void>((resolve) => setImmediate(resolve))
  assert.equal(settled, false)
  fixture.worker.state = 'installed'
  fixture.worker.dispatchEvent(new Event('statechange'))
  assert.equal(await result, true)
})

test('PWA check reports failed downloads and rejected workers instead of claiming the app is current', async () => {
  const fixture = registration()
  fixture.registration.update = async () => {
    throw new Error('offline')
  }
  await assert.rejects(
    checkPWAUpdate(
      fixture.registration as unknown as ServiceWorkerRegistration
    ),
    /offline/
  )
  fixture.registration.update = async () => {}
  fixture.registration.installing = fixture.worker as unknown as ServiceWorker
  fixture.worker.state = 'redundant'
  await assert.rejects(
    checkPWAUpdate(
      fixture.registration as unknown as ServiceWorkerRegistration
    ),
    /gagal dipasang/
  )
})

test('PWA check stops waiting when installation stalls', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const fixture = registration()
  fixture.registration.installing = fixture.worker as unknown as ServiceWorker
  const result = checkPWAUpdate(
    fixture.registration as unknown as ServiceWorkerRegistration
  )
  const rejected = assert.rejects(result, /terlalu lama/)
  await new Promise<void>((resolve) => setImmediate(resolve))
  context.mock.timers.tick(30_000)
  await rejected
})
