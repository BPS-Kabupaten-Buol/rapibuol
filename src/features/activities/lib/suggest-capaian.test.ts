import assert from 'node:assert/strict'
import { test } from 'node:test'
import { suggestCapaian } from './suggest-capaian.ts'

const prefix = 'Telah dilaksanakan kegiatan Survei dengan baik hingga tuntas '

test('capaian uses the target and unit even for zero or fractional targets', () => {
  assert.equal(suggestCapaian(' Survei ', 0, ' Desa '), prefix + '0 Desa')
  assert.equal(suggestCapaian('Survei', 2.5, 'Jam'), prefix + '2,5 Jam')
})

test('capaian needs a description and falls back when either quantity part is missing', () => {
  assert.equal(suggestCapaian('  ', 1, 'Desa'), '')
  assert.equal(suggestCapaian('Survei', null, 'Desa'), prefix + '100 persen')
  assert.equal(suggestCapaian('Survei', 1), prefix + '100 persen')
  assert.equal(suggestCapaian('Survei', 1, '  '), prefix + '100 persen')
})
