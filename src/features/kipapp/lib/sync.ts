import { z } from 'zod'
import type { Activity } from '../../activities/data/schema.ts'
import { activityKey } from './export.ts'
import { covers, periodDates, type SavedPlan } from './rencana.ts'

export const syncLabels = {
  synced: 'Tersinkron',
  pending: 'Belum tersinkron',
  failed: 'Gagal',
  changed: 'Diubah',
  uncertain: 'Perlu diperiksa',
}
export type SyncStatus = keyof typeof syncLabels
export const outcomes = {
  starting: 'Permintaan Save dimulai',
  'rk-error': 'RK, IKI, atau periode tidak sesuai. Periksa RK akun KiPApp.',
  'date-error':
    'Tanggal atau jam tidak tersedia. Periksa periode dan interval 15 menit.',
  'field-error': 'Isian ditolak KiPApp. Periksa Data Dukung dan Capaian SKP.',
  saved: 'Save terverifikasi di daftar KiPApp',
  matched: 'Dicocokkan dengan kegiatan yang sudah ada di KiPApp',
  blocked:
    'Gagal sebelum Save. Periksa RK, periode, isian dan kesiapan formulir.',
  paused: 'Dijeda sebelum Save',
  duplicate: 'Ada kegiatan serupa di KiPApp. Cocokkan sebelum mencoba lagi.',
  unavailable: 'Koneksi terputus. Hasil Save belum diketahui.',
  unverified: 'Save belum terverifikasi di daftar KiPApp.',
  absent: 'Tidak ditemukan saat pemeriksaan. Diizinkan mencoba lagi.',
}
export type Outcome = keyof typeof outcomes
export type SyncEntry = {
  activity_id: number
  revision: string
  created_at: string
  outcome: Outcome
}
export function syncStatus(activity: Activity, entry?: SyncEntry): SyncStatus {
  if (!entry || entry.outcome === 'paused' || entry.outcome === 'absent')
    return 'pending'
  if (entry.outcome === 'blocked' || entry.outcome.endsWith('-error'))
    return 'failed'
  if (entry.outcome === 'saved' || entry.outcome === 'matched')
    return entry.revision === activity.kip_revision ? 'synced' : 'changed'
  return 'uncertain'
}

export function canSend(status?: SyncStatus) {
  return status === 'pending' || status === 'failed'
}

const packet = z.strictObject({
  version: z.literal(1),
  tahun: z.int().min(2000).max(9999),
  periode: z.string().min(1).max(160),
  kegiatan: z
    .array(
      z.strictObject({
        rk_id: z.string().regex(/^\d{1,32}$/),
        tanggal: z.iso.date(),
        tanggalSelesai: z.iso.date().nullable(),
        kegiatan: z.string().trim().min(1),
        capaian: z.string(),
        dataDukung: z.string(),
        skp: z.boolean(),
      })
    )
    .max(1000),
})

type Remote = z.infer<typeof packet>['kegiatan'][number]
export type Comparison = {
  activity: Activity
  rk: string
  remote?: Remote
  reason: string
  action?: 'matched' | 'absent'
}

export function compareKip(
  input: unknown,
  all: Activity[],
  selected: Activity[],
  plans: SavedPlan[],
  user: string,
  latest: Map<number, SyncEntry>
) {
  const parsed = packet.safeParse(input)
  if (!parsed.success)
    throw new Error('Data kegiatan KiPApp tidak valid. Muat ulang periode.')
  const { tahun, periode, kegiatan } = parsed.data
  const span = periodDates(tahun, periode)
  const remote = new Map<string, Remote | null>()
  for (const r of kegiatan) {
    if (
      r.tanggal < span.mulai ||
      (r.tanggalSelesai ?? r.tanggal) > span.selesai ||
      (r.tanggalSelesai && r.tanggalSelesai < r.tanggal)
    )
      throw new Error('Tanggal kegiatan KiPApp tidak sesuai periode.')
    const key = activityKey(r.rk_id, r.tanggal, r.tanggalSelesai, r.kegiatan)
    remote.set(key, remote.has(key) ? null : r)
  }
  const byId = new Map(
    plans
      .filter(
        (p) => p.user_id === user && p.tahun === tahun && p.periode === periode
      )
      .map((p) => [p.id, p])
  )
  const counts = new Map<string, number>()
  for (const a of all) {
    const plan = byId.get(a.kip_rk_id ?? '')
    if (a.user_id !== user || a.parent_id != null || !plan) continue
    const key = activityKey(plan.kip_rk_id, a.date, a.end_date, a.description)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const rows: Comparison[] = []
  for (const a of selected) {
    const plan = byId.get(a.kip_rk_id ?? '')
    if (
      a.user_id !== user ||
      a.parent_id != null ||
      !plan ||
      !covers(plan, a.date, a.end_date)
    )
      continue
    const entry = latest.get(a.id)
    const status = syncStatus(a, entry)
    const key = activityKey(plan.kip_rk_id, a.date, a.end_date, a.description)
    const r = remote.get(key)
    const row: Comparison = { activity: a, rk: plan.kip_rk_id, reason: '' }
    if (status === 'synced') row.reason = 'Sudah tersinkron'
    else if (counts.get(key) !== 1 || r === null)
      row.reason = 'Kecocokan tidak unik'
    else if (r === undefined) {
      row.reason = 'Tidak ditemukan di KiPApp'
      if (status === 'uncertain' && entry?.revision === a.kip_revision)
        row.action = 'absent'
    } else {
      row.remote = r
      if (!r.skp || !r.capaian.trim() || !r.dataDukung.trim())
        row.reason = 'Capaian SKP atau bukti di KiPApp belum lengkap'
      else if (
        (a.kip_capaian?.trim() && a.kip_capaian.trim() !== r.capaian.trim()) ||
        (a.link_bukti_dukung?.trim() &&
          a.link_bukti_dukung.trim() !== r.dataDukung.trim())
      )
        row.reason = 'Capaian atau bukti berbeda'
      else {
        row.reason = 'RK, tanggal, dan kegiatan cocok'
        row.action = 'matched'
      }
    }
    rows.push(row)
  }
  return { rows, tahun, periode, total: kegiatan.length }
}
