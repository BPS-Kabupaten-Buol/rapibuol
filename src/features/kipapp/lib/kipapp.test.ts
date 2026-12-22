import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import { previewKip } from './export.ts'
import { parsePlans, comparePlans } from './rencana.ts'

const input = {
  version: 1,
  tahun: 2026,
  periode: '1 Juli - 30 September (Triwulan III)',
  rencana_kinerja: [
    {
      kip_rk_id: '009',
      nama: 'Statistik daerah',
      jenis: 'Utama',
      jumlah_iki: 2,
    },
  ],
}
const plans = parsePlans(JSON.stringify(input), 'owner')
const saved = { ...plans[0], id: 'plan' }
const activity: Activity = {
  id: 12,
  user_id: 'owner',
  kip_rk_id: saved.id,
  kip_capaian: 'Dua tabel disusun',
  date: '2026-07-01',
  end_date: '2026-09-30',
  start_time: '09:00:00',
  end_time: '10:30:00',
  volume: 4,
  realization: 2,
  description: 'Menyusun tabel',
  is_done: false,
  link_bukti_dukung: null,
  coordinates: null,
  unit: null,
  assignor: null,
  created_at: '',
  updated_at: null,
  notes: 'Catatan pribadi',
}

test('reimport compares by owner, period and source ID, not name', () => {
  assert.deepEqual([saved.mulai, saved.selesai], ['2026-07-01', '2026-09-30'])
  assert.equal(comparePlans(plans, [saved])[0].status, 'Sama')
  assert.equal(
    comparePlans(plans, [{ ...saved, nama: 'Nama sebelumnya' }])[0].status,
    'Berubah'
  )
  for (const change of [
    { user_id: 'other' },
    { tahun: 2025 },
    { periode: 'Tahunan' },
    { kip_rk_id: '9' },
  ])
    assert.equal(
      comparePlans(plans, [{ ...saved, ...change }])[0].status,
      'Baru'
    )
})
test('invalid dates, duplicate IDs and incompatible files are rejected', () => {
  for (const change of [
    { version: 2 },
    { tahun: 2025, periode: '1 Februari - 29 Februari' },
    { periode: '1 April - 31 Maret' },
    { periode: 'Triwulan III' },
    { rencana_kinerja: [] },
    { rencana_kinerja: [...input.rencana_kinerja, ...input.rencana_kinerja] },
    { rencana_kinerja: [{ ...input.rencana_kinerja[0], nama: '  ' }] },
  ])
    assert.throws(() =>
      parsePlans(JSON.stringify({ ...input, ...change }), 'owner')
    )
})
test('exports source ID, narrative and actual progress without private metadata', () => {
  const { data } = previewKip([activity], [saved], 'owner')
  assert.deepEqual(data, {
    version: 1,
    tahun: 2026,
    periode: input.periode,
    activities: [
      {
        activity_id: '12',
        rk_id: '009',
        rk_name: 'Statistik daerah',
        kegiatan: 'Menyusun tabel',
        capaian: 'Dua tabel disusun',
        tanggal: '2026-07-01',
        tanggalSelesai: '2026-09-30',
        jamMulai: '09:00',
        jamSelesai: '10:30',
        progres: 50,
        dataDukung: null,
      },
    ],
  })
  const manual = {
    ...activity,
    volume: null,
    kip_progres: 0,
    start_time: null,
    end_time: null,
    end_date: null,
  }
  assert.equal(
    previewKip([manual], [saved], 'owner').data?.activities[0].progres,
    0
  )
})
test('blocks the whole download on invalid, duplicate, foreign or out-of-period rows', () => {
  for (const change of [
    { id: 12 },
    { user_id: 'other' },
    { kip_rk_id: null },
    { date: '2026-06-30' },
    { end_date: '2026-10-01' },
    { kip_capaian: '  ' },
    { description: 'singkat' },
    { end_time: null },
    { end_time: '08:30' },
    { link_bukti_dukung: 'javascript:alert(1)' },
    { volume: 0, is_done: true },
    { realization: 5 },
  ]) {
    const preview = previewKip(
      [activity, { ...activity, id: 13, ...change }],
      [saved],
      'owner'
    )
    assert.equal(preview.data, null)
    assert.equal(preview.errors.length, 1)
  }
  assert.equal(
    previewKip([activity], [{ ...saved, user_id: 'other' }], 'owner').data,
    null
  )
  assert.equal(
    previewKip(
      [activity, { ...activity, id: 13, kip_rk_id: 'other' }],
      [saved, { ...saved, id: 'other', periode: 'Tahunan' }],
      'owner'
    ).data,
    null
  )
})
