import { createServer } from 'vite'
import { createElement } from 'react'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Activity } from '../../activities/data/schema.ts'

test('day/week markup uses a shared hour axis, top untimed activities, accessible events, and fluid columns', async () => {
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
    const { TimeGrid } = await server.ssrLoadModule(
      '/src/features/calendar/components/time-grid.tsx'
    )
    const activities = Array.from({ length: 5 }, (_, index) => ({
      id: index,
      description: `Tanpa jam ${index}`,
      date: '2026-11-16',
      end_date: null,
      start_time: null,
      end_time: null,
    })) as Activity[]
    activities.push({
      ...activities[0],
      id: 10,
      description: 'Rapat terjadwal',
      start_time: '08:00',
      end_time: '09:00',
    })
    const monday = new Date(2026, 10, 16)
    const render = (days: Date[]) =>
      renderToStaticMarkup(
        createElement(TimeGrid, {
          days,
          activities,
          onSelectDay: () => {},
          onSelectActivity: () => {},
        })
      )
    const day = render([monday])
    assert(!day.includes('Tanpa jam lengkap'))
    assert(day.includes('sticky top-14'))
    assert(day.includes('+3 lagi'))
    assert(day.indexOf('Tanpa jam 0') < day.indexOf('Rapat terjadwal'))
    assert(day.includes('calc(8 * var(--hour-height))'))
    assert(day.includes('calc(1 * var(--hour-height) - 2px)'))
    assert(day.includes('08:00 sampai 09:00'))
    assert(day.includes('23:00'))
    const week = render(
      Array.from({ length: 7 }, (_, index) => new Date(2026, 10, 16 + index))
    )
    assert(week.includes('repeat(7, minmax(0, 1fr))'))
    assert(week.includes('overflow-y-auto'))
    assert(!week.includes('min-w-['))

    activities.splice(0, activities.length, {
      ...activities[0],
      id: 11,
      description: 'Kegiatan lintas tanggal',
      end_date: '2026-11-18',
      start_time: '08:00',
      end_time: '17:00',
    })
    const stickyRange = render([monday])
    assert(stickyRange.includes('16 Nov 08:00 – 18 Nov 17:00</span>'))
    assert(!stickyRange.includes('absolute z-10'))
    assert(
      stickyRange.indexOf('Kegiatan lintas tanggal') <
        stickyRange.indexOf('00:00</span>')
    )
    const continuation = render([new Date(2026, 10, 17)])
    assert(continuation.includes('16 Nov 08:00 – 18 Nov 17:00</span>'))
    assert(!continuation.includes('absolute z-10'))
    const connected = render(
      Array.from({ length: 7 }, (_, index) => new Date(2026, 10, 16 + index))
    )
    assert.equal(
      (connected.match(/data-sticky-activity="11"/g) ?? []).length,
      1
    )
    assert(connected.includes('grid-column:2 / 5;grid-row:1'))
    assert(connected.includes('16 Nov 08:00 – 18 Nov 17:00</span>'))
    assert(!connected.includes('absolute z-10'))
    activities[0] = { ...activities[0], end_time: null }
    assert(render([monday]).includes('16 Nov 08:00 – 18 Nov</span>'))
    assert(!render([monday]).includes('absolute z-10'))
    activities[0] = { ...activities[0], start_time: null, end_time: '17:00' }
    assert(render([monday]).includes('16 Nov – 18 Nov 17:00</span>'))
    assert(!render([monday]).includes('absolute z-10'))
    activities[0] = {
      ...activities[0],
      end_date: null,
      start_time: '08:00',
      end_time: null,
    }
    const startOnly = render([monday])
    assert(!startOnly.includes('data-sticky-activity'))
    assert(startOnly.includes('calc(8 * var(--hour-height))'))
    assert(startOnly.includes('calc(1 * var(--hour-height) - 2px)'))
    activities[0] = { ...activities[0], start_time: null, end_time: '17:00' }
    const endOnly = render([monday])
    assert(!endOnly.includes('data-sticky-activity'))
    assert(endOnly.includes('calc(16 * var(--hour-height))'))
    assert(endOnly.includes('calc(1 * var(--hour-height) - 2px)'))
  } finally {
    await server.close()
  }
})
