import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import { recapGroups } from './recap.ts'
import type { SavedPlan } from './rencana.ts'

test('Rekap memisahkan periode RK dan menyertakan aktivitas utama sendiri meski capaian kosong', () => {
  const plan: SavedPlan = {
    id: 'first',
    user_id: 'owner',
    tahun: 2026,
    periode: 'Triwulan I',
    mulai: '2026-01-01',
    selesai: '2026-03-31',
    kip_rk_id: '009',
    nama: 'Statistik daerah',
    jenis: 'Utama',
    jumlah_iki: 1,
  }
  const row: Activity = {
    id: 1,
    user_id: plan.user_id,
    kip_rk_id: plan.id,
    description: 'Pengumpulan data',
    date: plan.mulai,
    end_date: null,
    start_time: null,
    end_time: null,
    volume: null,
    unit: null,
    assignor: null,
    is_done: false,
    created_at: plan.mulai,
    updated_at: null,
    link_bukti_dukung: null,
    coordinates: null,
  }
  const groups = recapGroups(
    [
      row,
      { ...row, id: 2, kip_rk_id: 'second' },
      { ...row, id: 3, parent_id: 1 },
      { ...row, id: 4, user_id: 'other' },
      { ...row, id: 5, kip_rk_id: null },
      { ...row, id: 6, kip_rk_id: 'foreign' },
      { ...row, id: 7 },
    ],
    [
      plan,
      { ...plan, id: 'second', periode: 'Triwulan II' },
      { ...plan, id: 'unused' },
      { ...plan, id: 'foreign', user_id: 'other' },
    ],
    plan.user_id
  )
  assert.deepEqual(
    groups.map(({ period, rows }) => [period, rows.map((a) => a.id)]),
    [
      ['2026 · Triwulan I', [1, 7]],
      ['2026 · Triwulan II', [2]],
    ]
  )
})
