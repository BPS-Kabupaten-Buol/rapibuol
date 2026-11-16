import { createServer } from 'vite'
import { createElement } from 'react'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'

test('progress markup hides absent targets, caps the bar without hiding overachievement, and labels +/- controls', async () => {
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../../../../', import.meta.url)),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    resolve: {
      alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) },
    },
    oxc: { jsx: { runtime: 'automatic' } },
  })
  try {
    const { ActivityProgress } = await server.ssrLoadModule(
      '/src/features/activities/components/activity-progress.tsx'
    )
    const { RealizationInput } = await server.ssrLoadModule(
      '/src/features/activities/components/realization-input.tsx'
    )
    for (const target of [null, undefined, 0]) {
      const html = renderToStaticMarkup(
        createElement(ActivityProgress, { target, realization: 4 })
      )
      assert.equal(html, '')
    }
    const zeroRealization = renderToStaticMarkup(
      createElement(ActivityProgress, { target: 10, realization: 0 })
    )
    assert(zeroRealization.includes('role="progressbar"'))
    assert(zeroRealization.includes('0%'))
    for (const [realization, color] of [
      [25, 'bg-yellow-400'],
      [75, 'bg-lime-500'],
      [100, 'bg-emerald-600'],
    ] as const) {
      const colored = renderToStaticMarkup(
        createElement(ActivityProgress, { target: 100, realization })
      )
      assert(colored.includes(color))
      assert(!colored.includes('bg-red-'))
      assert(!colored.includes('bg-orange-'))
    }
    const html = renderToStaticMarkup(
      createElement(ActivityProgress, {
        target: 10,
        realization: 12,
        unitName: 'Dokumen',
      })
    )
    assert(html.includes('12 / 10 Dokumen'))
    assert(!html.includes('Realisasi 12'))
    assert(!html.includes('/ Target'))
    assert(html.includes('120%'))
    assert(html.includes('aria-valuenow="100"'))
    assert(html.includes('width:100%'))
    assert(html.includes('bg-emerald-600'))
    const input = renderToStaticMarkup(
      createElement(RealizationInput, { value: 0, onValueChange: () => {} })
    )
    assert(input.includes('aria-label="Kurangi realisasi satu"'))
    assert(input.includes('aria-label="Tambah realisasi satu"'))
    assert.match(
      input,
      /<button[^>]*disabled=""[^>]*aria-label="Kurangi realisasi satu"/
    )
  } finally {
    await server.close()
  }
})
