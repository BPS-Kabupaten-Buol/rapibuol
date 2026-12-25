import { z } from 'zod'
import type { Activity } from '../../activities/data/schema.ts'
import { getActivityAchievement } from '../../activities/lib/activity-achievement.ts'
import { covers, periodLabel, type SavedPlan } from './rencana.ts'

const time = /^(?:[01]\d|2[0-3]):[0-5]\d(?::00(?:\.0+)?)?$/
const day = z.iso.date()
const url = z.url({ protocol: /^https?$/ })

export type KipActivity = {
  activity_id: string
  rk_id: string
  rk_name: string
  tanggal: string
  tanggalSelesai: string | null
  jamMulai: string | null
  jamSelesai: string | null
  kegiatan: string
  capaian: string
  progres: number
  dataDukung: string
}

export type KipBatch = {
  version: 1
  tahun: number
  periode: string
  activities: KipActivity[]
}

export function activityKey(
  rk: string,
  start: string,
  end: string | null,
  name: string
) {
  return [
    rk,
    start,
    end || start,
    name.trim().replace(/\s+/g, ' ').toLowerCase(),
  ].join('|')
}
export function prepareKip(
  activities: Activity[],
  plans: SavedPlan[],
  userId: string
) {
  const byId = new Map(
    plans.filter((p) => p.user_id === userId).map((p) => [p.id, p])
  )
  const seen = new Set<number>()
  const entries = new Set<string>()
  const errors: string[] = []
  const groups = new Map<string, { data: KipBatch; rows: Activity[] }>()
  for (const a of activities) {
    if (!a.is_done) continue
    const plan = byId.get(a.kip_rk_id ?? '')
    const issues: string[] = []
    if (!Number.isSafeInteger(a.id) || a.id <= 0 || seen.has(a.id))
      issues.push('ID tidak valid atau ganda')
    seen.add(a.id)
    if (a.user_id !== userId || a.parent_id != null)
      issues.push('bukan aktivitas utama akun ini')
    if (!plan) issues.push('pilih RK')
    else if (!/^\d{1,32}$/.test(plan.kip_rk_id) || !plan.nama.trim())
      issues.push('periksa ID dan nama RK')
    if (
      !day.safeParse(a.date).success ||
      (a.end_date !== null && !day.safeParse(a.end_date).success) ||
      (plan && !covers(plan, a.date, a.end_date))
    )
      issues.push('periksa tanggal dan periode RK')
    const start = a.start_time
    const end = a.end_time
    if (
      (start || end) &&
      (!start ||
        !end ||
        !time.test(start) ||
        !time.test(end) ||
        start.slice(0, 5) >= end.slice(0, 5))
    )
      issues.push('isi pasangan jam mulai dan selesai secara berurutan')
    else if (
      start &&
      end &&
      (Number(start.slice(3, 5)) % 15 || Number(end.slice(3, 5)) % 15)
    )
      issues.push('gunakan interval 15 menit')
    const kegiatan = a.description.trim()
    const capaian = a.kip_capaian?.trim() ?? ''
    const dataDukung = a.link_bukti_dukung?.trim() ?? ''
    if (kegiatan.replace(/\s+/g, ' ').length < 10)
      issues.push('deskripsi minimal 10 karakter')
    if (!dataDukung) issues.push('Link Bukti Dukung belum diisi')
    else if (
      !/^https?:\/\//i.test(dataDukung) ||
      !url.safeParse(dataDukung).success
    )
      issues.push('Link Bukti Dukung harus berupa URL HTTP atau HTTPS')
    else if (!capaian) issues.push('Capaian SKP belum diisi')
    else if (capaian.replace(/\s+/g, ' ').length < 10)
      issues.push('Capaian SKP kurang dari 10 karakter')
    const progres =
      a.kip_progres ?? getActivityAchievement(a.volume, a.realization)
    if (
      progres === null ||
      !Number.isFinite(progres) ||
      progres < 0 ||
      progres > 100 ||
      (a.kip_progres == null &&
        a.volume != null &&
        (a.realization ?? 0) > a.volume)
    )
      issues.push('isi progres KiPApp 0–100%')
    const label = plan ? periodLabel(plan) : ''
    if (plan && !issues.length) {
      const key =
        label + '|' + activityKey(plan.kip_rk_id, a.date, a.end_date, kegiatan)
      if (entries.has(key))
        issues.push('kegiatan serupa pada RK dan tanggal yang sama')
      entries.add(key)
    }
    if (!plan || progres === null || issues.length) {
      errors.push(`#${a.id} · ${kegiatan}: ${issues.join('; ')}.`)
      continue
    }
    let group = groups.get(label)
    if (!group) {
      group = {
        data: {
          version: 1,
          tahun: plan.tahun,
          periode: plan.periode,
          activities: [],
        },
        rows: [],
      }
      groups.set(label, group)
    }
    group.rows.push(a)
    group.data.activities.push({
      activity_id: String(a.id),
      rk_id: plan.kip_rk_id,
      rk_name: plan.nama,
      tanggal: a.date,
      tanggalSelesai: a.end_date,
      jamMulai: start?.slice(0, 5) || null,
      jamSelesai: end?.slice(0, 5) || null,
      kegiatan,
      capaian,
      progres,
      dataDukung,
    })
  }
  return { groups, errors }
}

// Pilihan eksplisit dan unduhan tidak boleh memotong aktivitas selesai yang tidak valid.
export function previewKip(
  activities: Activity[],
  plans: SavedPlan[],
  userId: string
) {
  const { groups, errors } = prepareKip(activities, plans, userId)
  if (groups.size > 1) errors.push('Pilih satu periode SKP saja.')
  const data = errors.length
    ? null
    : (groups.values().next().value?.data ?? null)
  return { errors, data }
}
