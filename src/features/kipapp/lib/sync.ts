import { z } from 'zod'
import type { Activity } from '../../activities/data/schema.ts'
import { getActivityAchievement } from '../../activities/lib/activity-achievement.ts'
import { activityKey, previewKip, type KipActivity } from './export.ts'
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
  editing: 'Pembaruan dimulai. Cocokkan sebelum mencoba lagi.',
  updated: 'Edit terverifikasi pada ID kegiatan KiPApp yang sama',
  'edit-blocked': 'Edit dihentikan sebelum Save. Ambil ulang daftar KiPApp.',
  'edit-uncertain': 'Hasil Edit belum pasti. Periksa kegiatan di KiPApp.',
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
  baseline_revision?: string | null
  event_id?: string
}
export function syncStatus(activity: Activity, entry?: SyncEntry): SyncStatus {
  if (!entry || entry.outcome === 'paused' || entry.outcome === 'absent')
    return 'pending'
  if (entry.outcome === 'blocked' || entry.outcome.endsWith('-error'))
    return 'failed'
  if (entry.outcome === 'edit-blocked')
    return entry.baseline_revision &&
      entry.baseline_revision !== activity.kip_revision
      ? 'changed'
      : 'uncertain'
  if (
    entry.outcome === 'saved' ||
    entry.outcome === 'matched' ||
    entry.outcome === 'updated'
  )
    return entry.revision === activity.kip_revision ? 'synced' : 'changed'
  return 'uncertain'
}

export function canSend(status?: SyncStatus) {
  return status === 'pending' || status === 'failed'
}

export function saveNeedsReview(outcome: Outcome) {
  return (
    outcome === 'duplicate' ||
    outcome === 'unverified' ||
    outcome === 'unavailable'
  )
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
    kegiatan: z.string().regex(/\S/),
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
  editable: z.boolean().optional(),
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
    r.kegiatan.trim(),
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
    r.kegiatan.trim().replace(/\s+/g, ' ').toLowerCase()
  )
    fields.push('kegiatan')
  if (local.progres !== r.progres) fields.push('progres')
  if (local.capaian.trim() !== r.capaian.trim()) fields.push('capaian')
  if (local.dataDukung.trim() !== r.dataDukung.trim()) fields.push('bukti')
  if (!r.skp) fields.push('centang SKP')
  return fields
}

export async function savedIdentity(
  input: unknown,
  sent: KipActivity,
  expectedId?: string
) {
  const parsed = remoteRow.safeParse(input)
  if (
    !parsed.success ||
    (expectedId !== undefined &&
      (parsed.data.remote_id !== expectedId ||
        parsed.data.kegiatan !== sent.kegiatan.trim())) ||
    parsed.data.dikirim ||
    differences(sent, parsed.data).length
  ) {
    throw new Error('Hasil Save tidak sesuai dengan kegiatan yang dikirim.')
  }
  return identity(parsed.data)
}
export type KipEdit = {
  activity: Activity
  baseline: Identity
  before: Remote
  after: KipActivity
  overwrite: boolean
}

export function editFields({ before, after }: KipEdit) {
  const pairs: [string, string, string][] = [
    ['RK', `#${before.rk_id}`, `#${after.rk_id}`],
    ['Tanggal', before.tanggal, after.tanggal],
    [
      'Tanggal selesai',
      before.tanggalSelesai ?? '',
      after.tanggalSelesai ?? '',
    ],
    ['Jam mulai', before.jamMulai ?? '', after.jamMulai ?? ''],
    ['Jam selesai', before.jamSelesai ?? '', after.jamSelesai ?? ''],
    ['Kegiatan', before.kegiatan, after.kegiatan],
    [
      'Progres',
      before.progres === null ? '' : `${before.progres}%`,
      `${after.progres}%`,
    ],
    ['Capaian SKP', before.capaian, after.capaian],
    ['Data Dukung', before.dataDukung, after.dataDukung],
    ['Masukan ke capaian SKP', before.skp ? 'Ya' : 'Tidak', 'Ya'],
  ]
  return pairs.filter(([, from, to]) => from !== to)
}

export type Comparison = {
  activity: Activity
  rk: string
  remote?: Remote
  identity?: Identity
  change?: 'local' | 'remote' | 'conflict' | 'missing'
  edit?: KipEdit
  reason: string
  action?: 'matched' | 'absent'
  replaces?: string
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
  const { tahun, periode, kegiatan, editable } = parsed.data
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
    const original = linked ? byRemoteId.get(linked) : undefined
    const missing = !!linked && !original
    const r = original ?? remote.get(key)
    const row: Comparison = { activity: a, rk: plan.kip_rk_id, reason: '' }
    rows.push(row)
    if (missing) row.change = 'missing'
    if (
      (entry?.outcome === 'editing' || entry?.outcome === 'starting') &&
      Date.now() - Date.parse(entry.created_at) < 120000
    ) {
      row.reason =
        'Penyimpanan masih berlangsung. Cocokkan kembali setelah dua menit.'
      continue
    }
    if (!original && (counts.get(key) !== 1 || r === null)) {
      row.reason = 'Kecocokan tidak unik'
      continue
    }
    if (!r) {
      if (
        missing ||
        entry?.outcome === 'saved' ||
        entry?.outcome === 'matched'
      ) {
        row.reason = linked
          ? `ID ${linked} tidak ditemukan. Periksa akun dan periode sebelum mengizinkan kirim ulang.`
          : 'Kegiatan lama tidak ditemukan. Periksa akun dan periode.'
        if (entry?.event_id) {
          row.replaces = entry.event_id
          row.action = 'absent'
        }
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
    if (!original && claimed.has(r.remote_id)) {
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
    const hasCapaian = !!r.capaian.trim()
    const hasEvidence = !!r.dataDukung.trim()
    const complete = r.skp && hasCapaian && hasEvidence && r.progres !== null
    const incompleteReason = complete
      ? ''
      : [
          !hasEvidence
            ? 'Link Bukti Dukung belum diisi di KiPApp.'
            : !hasCapaian && 'Capaian SKP belum diisi di KiPApp.',
          r.progres === null && 'Progres belum diisi di KiPApp.',
          !r.skp && 'Kegiatan belum dimasukkan ke capaian SKP di KiPApp.',
        ]
          .filter(Boolean)
          .join(' ')
    // ID pengganti harus dikonfirmasi satu per satu, bukan sasaran Edit.
    if (missing) {
      row.reason = `ID ${linked} tidak ditemukan. `
      if (!complete || diff.length || !entry.event_id) {
        row.reason += `Ada kegiatan serupa. Periksa di KiPApp sebelum melanjutkan.${incompleteReason ? ` ${incompleteReason}` : ''}${diff.length ? ` Berbeda: ${diff.join(', ')}.` : ''}`
      } else {
        row.reason += `Semua isian cocok dengan ID ${r.remote_id}. Centang untuk menautkan ID baru tanpa mengirim ulang.`
        row.action = 'matched'
        row.replaces = entry.event_id
        row.identity = await identity(r)
      }
      continue
    }
    const localChanged =
      (entry?.baseline_revision ?? entry?.revision) !== a.kip_revision
    const current = linked ? await identity(r) : undefined
    const remoteChanged = current && current.remote_hash !== entry?.remote_hash
    const interrupted =
      entry?.outcome === 'editing' ||
      entry?.outcome === 'edit-uncertain' ||
      entry?.outcome === 'edit-blocked'
    if (
      linked &&
      (localChanged || remoteChanged) &&
      a.description.trim() !== r.kegiatan.trim() &&
      !diff.includes('kegiatan')
    )
      diff.push('kegiatan')
    if (
      linked &&
      ((!localChanged && !interrupted && !remoteChanged) ||
        diff.length ||
        !complete)
    ) {
      if (remoteChanged && localChanged) {
        row.change = 'conflict'
        row.reason = 'Konflik: RapiBuol dan KiPApp sama-sama berubah.'
      } else if (remoteChanged) {
        row.change = 'remote'
        row.reason = 'Diubah di KiPApp.'
      } else if (localChanged) {
        row.change = 'local'
        row.reason = 'Diubah di RapiBuol.'
      } else if (complete) row.reason = 'Sudah tersinkron'
      if (row.change && diff.length) {
        const existing = remote.get(key)
        if (r.dikirim) row.reason += ' Sudah dikirim untuk penilaian.'
        else if (!a.is_done)
          row.reason += ' Tandai aktivitas Selesai sebelum memperbarui KiPApp.'
        else if (editable === undefined)
          row.reason += ' Edit memerlukan ekstensi v1.11 atau lebih baru.'
        else if (!editable)
          row.reason += ' SKP terkunci atau izin Edit tidak tersedia.'
        else if (
          counts.get(key) !== 1 ||
          existing === null ||
          (existing && existing.remote_id !== linked)
        )
          row.reason += ' Kegiatan tujuan tidak unik.'
        else if (entry.remote_hash && a.kip_revision) {
          const result = previewKip([a], [plan], user)
          const after = result.data?.activities[0]
          if (!after) row.reason += ` ${result.errors.join(' ')}`
          else
            row.edit = {
              activity: a,
              baseline: { remote_id: linked, remote_hash: entry.remote_hash },
              before: r,
              after,
              overwrite: !!remoteChanged,
            }
        }
      }
    } else if (complete && !diff.length) {
      row.reason = linked
        ? 'Kedua sisi sudah sama. Perbarui status.'
        : 'Data cocok. Tautkan ID kegiatan KiPApp.'
      row.action = 'matched'
      row.identity = current ?? (await identity(r))
    }
    if (incompleteReason)
      row.reason += `${row.reason ? ' ' : ''}${incompleteReason}`
    if (diff.length)
      row.reason += `${row.reason ? ' ' : ''}Berbeda: ${diff.join(', ')}.`
  }
  return { rows, tahun, periode, total: kegiatan.length }
}
