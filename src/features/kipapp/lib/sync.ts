import { z } from 'zod'
import type { Activity } from '../../activities/data/schema.ts'
import { getActivityAchievement } from '../../activities/lib/activity-achievement.ts'
import { activityKey, type KipActivity } from './export.ts'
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
  remote_id?: string | null
  remote_hash?: string | null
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

const identifier = z.string().regex(/^\d{1,32}$/)
const time = z.iso.time({ precision: -1 }).nullable()
const remoteRow = z
  .strictObject({
    remote_id: identifier,
    rk_id: identifier,
    tanggal: z.iso.date(),
    tanggalSelesai: z.iso.date().nullable(),
    jamMulai: time,
    jamSelesai: time,
    kegiatan: z.string().trim().min(1),
    capaian: z.string(),
    dataDukung: z.string(),
    progres: z.number().min(0).max(100).nullable(),
    skp: z.boolean(),
    dikirim: z.boolean(),
  })
  .refine((r) =>
    r.jamMulai === null
      ? r.jamSelesai === null
      : r.jamSelesai !== null && r.jamMulai < r.jamSelesai
  )
const packet = z.strictObject({
  version: z.literal(1),
  tahun: z.int().min(2000).max(9999),
  periode: z.string().min(1).max(160),
  kegiatan: z.array(remoteRow).max(1000),
})

type Remote = z.infer<typeof remoteRow>
export type Identity = { remote_id: string; remote_hash: string }

// Urutan tetap, tidak menyimpan salinan teks kegiatan atau URL bukti di riwayat.
async function identity(r: Remote): Promise<Identity> {
  const fields = [
    r.rk_id,
    r.tanggal,
    r.tanggalSelesai ?? r.tanggal,
    r.jamMulai,
    r.jamSelesai,
    r.kegiatan,
    r.progres,
    r.capaian.trim(),
    r.dataDukung.trim(),
    r.skp,
  ]
  const bytes = new TextEncoder().encode(JSON.stringify(fields))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return {
    remote_id: r.remote_id,
    remote_hash: Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, '0')
    ).join(''),
  }
}

function differences(
  local: Omit<KipActivity, 'activity_id' | 'rk_name' | 'progres'> & {
    progres: number | null
  },
  r: Remote
) {
  const fields: string[] = []
  if (local.rk_id !== r.rk_id) fields.push('RK')
  if (
    local.tanggal !== r.tanggal ||
    (local.tanggalSelesai ?? local.tanggal) !== (r.tanggalSelesai ?? r.tanggal)
  )
    fields.push('tanggal')
  if (local.jamMulai !== r.jamMulai || local.jamSelesai !== r.jamSelesai)
    fields.push('jam')
  if (
    local.kegiatan.trim().replace(/\s+/g, ' ').toLowerCase() !==
    r.kegiatan.replace(/\s+/g, ' ').toLowerCase()
  )
    fields.push('kegiatan')
  if (local.progres !== r.progres) fields.push('progres')
  if (local.capaian.trim() !== r.capaian.trim()) fields.push('capaian')
  if (local.dataDukung.trim() !== r.dataDukung.trim()) fields.push('bukti')
  if (!r.skp) fields.push('centang SKP')
  return fields
}

export async function savedIdentity(input: unknown, sent: KipActivity) {
  const parsed = remoteRow.safeParse(input)
  if (
    !parsed.success ||
    parsed.data.dikirim ||
    differences(sent, parsed.data).length
  ) {
    throw new Error('Hasil Save tidak sesuai dengan kegiatan yang dikirim.')
  }
  return identity(parsed.data)
}
export type Comparison = {
  activity: Activity
  rk: string
  remote?: Remote
  identity?: Identity
  change?: 'local' | 'remote' | 'conflict' | 'missing'
  reason: string
  action?: 'matched' | 'absent'
}

export async function compareKip(
  input: unknown,
  all: Activity[],
  selected: Activity[],
  plans: SavedPlan[],
  user: string,
  latest: Map<number, SyncEntry>
) {
  const parsed = packet.safeParse(input)
  if (!parsed.success)
    throw new Error(
      'Data kegiatan KiPApp tidak valid. Gunakan ekstensi v1.10 atau lebih baru dan muat ulang periode.'
    )
  const { tahun, periode, kegiatan } = parsed.data
  const span = periodDates(tahun, periode)
  const remote = new Map<string, Remote | null>()
  const byRemoteId = new Map<string, Remote>()
  const claimed = new Set<string>()
  for (const entry of latest.values()) {
    if (entry.remote_id) claimed.add(entry.remote_id)
  }
  for (const r of kegiatan) {
    if (
      r.tanggal < span.mulai ||
      (r.tanggalSelesai ?? r.tanggal) > span.selesai ||
      (r.tanggalSelesai && r.tanggalSelesai < r.tanggal)
    )
      throw new Error('Tanggal kegiatan KiPApp tidak sesuai periode.')
    if (byRemoteId.has(r.remote_id))
      throw new Error('ID kegiatan KiPApp ganda. Periksa daftar Pelaksanaan.')
    byRemoteId.set(r.remote_id, r)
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
    if (a.user_id !== user || a.parent_id != null) continue
    const entry = latest.get(a.id)
    const linked = entry?.remote_id
    const plan = byId.get(a.kip_rk_id ?? '')
    if (!plan || !covers(plan, a.date, a.end_date)) {
      const previous = linked && byRemoteId.get(linked)
      if (previous) {
        const changed =
          (await identity(previous)).remote_hash !== entry.remote_hash
        rows.push({
          activity: a,
          rk: previous.rk_id,
          remote: previous,
          change: changed ? 'conflict' : 'local',
          reason: changed
            ? 'Konflik: periode atau RK lokal berubah dan kegiatan di KiPApp juga berubah.'
            : 'RK atau tanggal di RapiBuol tidak lagi sesuai periode ini.',
        })
      }
      continue
    }
    const key = activityKey(plan.kip_rk_id, a.date, a.end_date, a.description)
    // ID yang pernah tersimpan tidak boleh diganti lewat pencocokan teks.
    const r = linked ? byRemoteId.get(linked) : remote.get(key)
    const row: Comparison = { activity: a, rk: plan.kip_rk_id, reason: '' }
    rows.push(row)
    if (!linked && (counts.get(key) !== 1 || r === null)) {
      row.reason = 'Kecocokan tidak unik'
      continue
    }
    if (!r) {
      if (linked) {
        row.change = 'missing'
        row.reason = `ID ${linked} tidak ditemukan di periode KiPApp ini. Periksa akun dan periode.`
      } else {
        row.reason = 'Tidak ditemukan di KiPApp'
        if (
          syncStatus(a, entry) === 'uncertain' &&
          entry?.revision === a.kip_revision
        )
          row.action = 'absent'
      }
      continue
    }
    if (!linked && claimed.has(r.remote_id)) {
      row.reason = 'ID KiPApp sudah terkait dengan aktivitas lain.'
      continue
    }
    row.remote = r
    const diff = differences(
      {
        rk_id: plan.kip_rk_id,
        tanggal: a.date,
        tanggalSelesai: a.end_date,
        jamMulai: a.start_time?.slice(0, 5) || null,
        jamSelesai: a.end_time?.slice(0, 5) || null,
        kegiatan: a.description,
        progres:
          a.kip_progres ?? getActivityAchievement(a.volume, a.realization),
        capaian: a.kip_capaian ?? '',
        dataDukung: a.link_bukti_dukung ?? '',
      },
      r
    )
    const complete =
      r.skp && r.capaian.trim() && r.dataDukung.trim() && r.progres !== null
    const localChanged = entry?.revision !== a.kip_revision
    if (linked && (!localChanged || diff.length || !complete)) {
      const remoteChanged =
        entry.remote_hash !== (await identity(r)).remote_hash
      if (remoteChanged && localChanged) {
        row.change = 'conflict'
        row.reason = 'Konflik: RapiBuol dan KiPApp sama-sama berubah.'
      } else if (remoteChanged) {
        row.change = 'remote'
        row.reason = 'Diubah di KiPApp.'
      } else if (localChanged) {
        row.change = 'local'
        row.reason = 'Diubah di RapiBuol.'
      } else row.reason = 'Sudah tersinkron'
    } else if (!complete)
      row.reason = 'Capaian SKP, progres, atau bukti di KiPApp belum lengkap.'
    else if (!diff.length) {
      row.reason = linked
        ? 'Kedua sisi sudah sama. Perbarui status.'
        : 'Data cocok. Tautkan ID kegiatan KiPApp.'
      row.action = 'matched'
      row.identity = await identity(r)
    }
    if (diff.length)
      row.reason += `${row.reason ? ' ' : ''}Berbeda: ${diff.join(', ')}.`
  }
  return { rows, tahun, periode, total: kegiatan.length }
}
