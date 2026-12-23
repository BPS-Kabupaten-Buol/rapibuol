import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { ROLE_ADMIN, ROLE_KEPALA_SATKER } from '../../lib/roles.ts'
import { getGuideSections, matchesGuide } from './guides.ts'

test('help topics follow role permissions and team leadership independently', () => {
  const topicsFor = (roles: number[], leadsTeam = false) =>
    getGuideSections(roles, leadsTeam).flatMap(({ guides }) =>
      guides.map(({ id }) => id)
    )

  const common = topicsFor([])
  for (const id of [
    'masuk',
    'passkey',
    'ekstensi-kipapp',
    'dashboard-saya',
    'catat-aktivitas',
    'subtask',
    'google-tasks',
    'kalender',
    'board',
    'laporan',
    'akun',
  ]) {
    assert.ok(common.includes(id), `Missing common topic: ${id}`)
  }
  for (const id of [
    'dashboard-tim',
    'dashboard-satker',
    'kelola-tim',
    'kelola-users',
  ]) {
    assert.ok(!common.includes(id), `Restricted topic visible: ${id}`)
  }
  assert.deepEqual(topicsFor([], true), [...common, 'dashboard-tim'])
  assert.deepEqual(topicsFor([ROLE_KEPALA_SATKER]), [
    ...common,
    'dashboard-satker',
    'kelola-tim',
  ])
  assert.deepEqual(topicsFor([ROLE_ADMIN], true), [
    ...common,
    'dashboard-tim',
    'dashboard-satker',
    'kelola-tim',
    'kelola-users',
  ])
})

test('help search matches words from steps and only uses visible guides', () => {
  const common = getGuideSections([], false).flatMap(({ guides }) => guides)
  assert.deepEqual(
    common
      .filter((guide) => matchesGuide(guide, '  kisi MINGGU '))
      .map(({ id }) => id),
    ['kalender']
  )
  assert.ok(
    !common.some((guide) => matchesGuide(guide, 'Manage Roles & Teams'))
  )
  for (const query of ['sidik jari android', 'Face ID iPhone', 'ganti HP']) {
    assert.equal(
      common.find((guide) => matchesGuide(guide, query))?.to,
      '/settings/account'
    )
  }
  assert.deepEqual(
    common
      .filter((guide) => matchesGuide(guide, 'drag and drop'))
      .map(({ id }) => id),
    ['subtask']
  )
})

test('every guide ships with a captioned screenshot', () => {
  const all = getGuideSections([ROLE_ADMIN, ROLE_KEPALA_SATKER], true)
  const ids = new Set<string>()
  for (const { guides } of all) {
    for (const guide of guides) {
      assert.ok(!ids.has(guide.id), `Duplicate topic: ${guide.id}`)
      ids.add(guide.id)
      assert.ok(guide.images.length > 0, `No images for ${guide.id}`)
      for (const [file, caption] of guide.images) {
        assert.ok(caption.trim(), `Missing caption for ${file}`)
        assert.ok(
          existsSync(new URL(`./screenshots/${file}.webp`, import.meta.url)),
          `Missing image: ${file}`
        )
      }
    }
  }
})
