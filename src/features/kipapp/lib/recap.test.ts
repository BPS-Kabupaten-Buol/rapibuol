import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import {
  recapGroups,
  recapReadiness,
  recapActivityState,
  recapUnassigned,
} from './recap.ts'
import { orderedPeriods, resolvePeriod, type SavedPlan } from './rencana.ts'
import type { SyncStatus } from './sync.ts'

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

  const withoutRk = { ...row, kip_rk_id: null }
  const candidates = [
    row,
    { ...withoutRk, id: 8 },
    { ...withoutRk, id: 9, date: '2025-12-31', end_date: '2026-01-02' },
    { ...withoutRk, id: 10, date: '2026-04-01' },
    { ...withoutRk, id: 11, parent_id: 1 },
    { ...withoutRk, id: 12, user_id: 'other' },
  ]
  assert.deepEqual(
    recapUnassigned(candidates, plan.user_id, plan).map((a) => a.id),
    [8, 9]
  )
  assert.deepEqual(
    recapUnassigned(candidates, plan.user_id).map((a) => a.id),
    [8, 9, 10]
  )
})

test('default periode mengikuti tanggal mulai terbaru, termasuk RK yang belum dipakai', () => {
  const plan = (
    tahun: number,
    periode: string,
    mulai: string,
    selesai: string
  ) => ({ tahun, periode, mulai, selesai })
  const older = plan(2025, 'Triwulan IV', '2025-10-01', '2025-12-31')
  const annual = plan(2026, 'Tahunan', '2026-01-01', '2026-12-31')
  const latest = plan(2026, 'Triwulan IV', '2026-10-01', '2026-12-31')
  const periods = orderedPeriods([older, latest, annual, latest])
  assert.deepEqual(periods, [
    '2026 · Triwulan IV',
    '2026 · Tahunan',
    '2025 · Triwulan IV',
  ])
  assert.equal(resolvePeriod(periods), periods[0])
  assert.equal(resolvePeriod(periods, 'all'), 'all')
  assert.equal(resolvePeriod(periods, periods[2]), periods[2])
  assert.equal(resolvePeriod(periods, 'periode dihapus'), periods[0])
  assert.equal(resolvePeriod([]), 'all')
})

test('rekap membedakan belum selesai, belum lengkap, dan siap disimpan', () => {
  const plan: SavedPlan = {
    id: 'rk',
    user_id: 'owner',
    tahun: 2026,
    periode: 'Triwulan I',
    mulai: '2026-01-01',
    selesai: '2026-03-31',
    kip_rk_id: '9',
    nama: 'Statistik daerah',
    jenis: 'Utama',
    jumlah_iki: 1,
  }
  const base: Activity = {
    id: 1,
    user_id: 'owner',
    kip_rk_id: plan.id,
    description: 'Menyusun tabel statistik',
    date: plan.mulai,
    end_date: null,
    start_time: null,
    end_time: null,
    volume: 1,
    realization: 1,
    unit: null,
    assignor: null,
    is_done: true,
    created_at: plan.mulai,
    updated_at: null,
    link_bukti_dukung: 'https://example.org/bukti',
    coordinates: null,
    kip_capaian: 'Laporan disusun dengan baik',
    kip_progres: 100,
  }
  const rows = [
    { ...base, id: 8, is_done: false },
    base,
    { ...base, id: 2 },
    { ...base, id: 3, link_bukti_dukung: null },
    { ...base, id: 4 },
    { ...base, id: 5 },
    { ...base, id: 6 },
    { ...base, id: 7, description: 'Pemeriksaan hasil survei' },
  ]
  const status = new Map<number, SyncStatus>([
    [8, 'pending'],
    [1, 'pending'],
    [2, 'pending'],
    [3, 'pending'],
    [4, 'synced'],
    [5, 'uncertain'],
    [6, 'changed'],
    [7, 'failed'],
  ])
  const ready = recapReadiness(rows, [plan], 'owner', status)
  assert.deepEqual([...ready], [1, 7])
  assert.deepEqual(
    rows.map((row) =>
      recapActivityState(status.get(row.id), ready.has(row.id), row.is_done)
    ),
    [
      'unfinished',
      'ready',
      'incomplete',
      'incomplete',
      'synced',
      'review',
      'review',
      'ready',
    ]
  )
  assert.equal(recapActivityState(undefined, true, true), 'unknown')
  assert.equal(recapActivityState('synced', false, false), 'synced')
  assert.equal(recapActivityState('uncertain', false, false), 'review')
})
