import { z } from 'zod'
import { format, isValid, parse } from 'date-fns'
import { id } from 'date-fns/locale'
import type { Activity } from '../../activities/data/schema.ts'
import { readPlansCsv } from './csv.ts'

const row = z.strictObject({
  kip_rk_id: z.string().regex(/^\d{1,32}$/),
  nama: z.string().trim().min(1).max(4000),
  jenis: z.enum(['Utama', 'Tambahan']),
  jumlah_iki: z.int().nonnegative().max(2147483647),
})

export const planChanges = row.omit({ kip_rk_id: true })

const fileSchema = z.strictObject({
  version: z.literal(1),
  tahun: z.int().min(2000).max(9999),
  periode: z.string().trim().max(160),
  rencana_kinerja: z.array(row).min(1).max(1000),
})

export type Plan = z.infer<typeof row> & {
  tahun: number
  periode: string
  mulai: string
  selesai: string
  user_id: string
}
export type SavedPlan = Plan & { id: string }

export type ManagedPlan = SavedPlan & {
  synced_at: string
  activities?: { count: number }[]
}

export function removablePlans(rows: ManagedPlan[]) {
  return rows.filter((plan) => plan.activities?.[0]?.count === 0)
}

export function periodLabel(plan: Pick<Plan, 'tahun' | 'periode'>) {
  return `${plan.tahun} · ${plan.periode}`
}

export function orderedPeriods(
  plans: readonly Pick<Plan, 'tahun' | 'periode' | 'mulai' | 'selesai'>[]
) {
  return [
    ...new Set(
      [...plans]
        .sort(
          (a, b) =>
            b.mulai.localeCompare(a.mulai) ||
            b.selesai.localeCompare(a.selesai) ||
            a.periode.localeCompare(b.periode, 'id')
        )
        .map(periodLabel)
    ),
  ]
}

export function resolvePeriod(periods: string[], selected?: string) {
  return selected && (selected === 'all' || periods.includes(selected))
    ? selected
    : (periods[0] ?? 'all')
}

export function groupPlans<T extends SavedPlan>(plans: T[]) {
  const groups = new Map<string, T[]>()
  for (const plan of plans) {
    const label = periodLabel(plan)
    const group = groups.get(label)
    if (group) group.push(plan)
    else groups.set(label, [plan])
  }
  return groups
}

export function filterPlans<T extends SavedPlan>(
  plans: T[],
  period: string,
  query: string
) {
  const terms = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}#]+/u)
    .filter(Boolean)
  return plans.filter((p) => {
    if (period && periodLabel(p) !== period) return false
    if (!terms.length) return true
    const words = p.nama.toLowerCase().split(/[^\p{L}\p{N}]+/u)
    return terms.every((term) => {
      if (term.startsWith('#')) return p.kip_rk_id.includes(term.slice(1))
      // Singkatan seperti KSA tidak boleh cocok dengan kata “pemeriksaan”.
      return (
        p.kip_rk_id.includes(term) ||
        words.some((word) =>
          term.length <= 3 ? word.startsWith(term) : word.includes(term)
        )
      )
    })
  })
}

export function parsePlans(source: string, userId: string): Plan[] {
  const input = source.trimStart()
  const parsed = fileSchema.safeParse(
    input.startsWith('{') ? JSON.parse(input) : readPlansCsv(input)
  )
  if (!parsed.success)
    throw new Error(
      'Gunakan berkas CSV atau JSON Ekspor RK KiPApp berisi 1–1.000 RK.'
    )
  const { tahun, periode, rencana_kinerja } = parsed.data
  const { mulai, selesai } = periodDates(tahun, periode)
  if (
    new Set(rencana_kinerja.map((r) => r.kip_rk_id)).size !==
    rencana_kinerja.length
  ) {
    throw new Error('Ada ID RK ganda dalam berkas. Ekspor ulang dari KiPApp.')
  }
  return rencana_kinerja.map((r) => ({
    ...r,
    tahun,
    periode,
    mulai,
    selesai,
    user_id: userId,
  }))
}

export function periodDates(tahun: number, periode: string) {
  const range =
    /^(\d{1,2} [a-z]+)\s*[-–]\s*(\d{1,2} [a-z]+)(?: \([^()]+\))?$/i.exec(
      periode
    )
  if (!range) throw new Error('Rentang periode SKP tidak dikenali.')
  const date = (day: string) => {
    const value = parse(`${day} ${tahun}`, 'd MMMM yyyy', new Date(0), {
      locale: id,
    })
    if (!isValid(value)) throw new Error('Tanggal periode SKP tidak valid.')
    return format(value, 'yyyy-MM-dd')
  }
  const mulai = date(range[1])
  const selesai = date(range[2])
  if (selesai < mulai) throw new Error('Periode SKP terbalik.')
  return { mulai, selesai }
}

export function covers(plan: Plan, start: string, end: string | null) {
  const last = end || start
  return plan.mulai <= start && start <= last && last <= plan.selesai
}

const isoDay = z.iso.date()

export function eligiblePlans(
  activities: Activity[],
  plans: SavedPlan[],
  userId: string
) {
  if (!activities.length) return []
  let first = activities[0].date
  let last = first
  const seen = new Set<number>()
  for (const activity of activities) {
    const { id, date, end_date } = activity
    const end = end_date ?? date
    if (
      activity.user_id !== userId ||
      activity.parent_id != null ||
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      seen.has(id) ||
      !isoDay.safeParse(date).success ||
      !isoDay.safeParse(end).success ||
      end < date
    )
      return []
    seen.add(id)
    if (date < first) first = date
    if (end > last) last = end
  }
  return plans.filter(
    (plan) => plan.user_id === userId && covers(plan, first, last)
  )
}

export function assignmentRows(activities: Activity[], plan: SavedPlan) {
  return activities
    .filter((a) => a.kip_rk_id !== plan.id)
    .map(({ id, date, end_date, kip_rk_id }) => ({
      id,
      date,
      end_date,
      kip_rk_id: kip_rk_id ?? null,
    }))
}

export function comparePlans(plans: Plan[], saved: SavedPlan[]) {
  const { tahun, periode, user_id } = plans[0]
  const existing = new Map(
    saved
      .filter(
        (r) =>
          r.user_id === user_id && r.tahun === tahun && r.periode === periode
      )
      .map((r) => [r.kip_rk_id, r])
  )
  return plans.map((plan) => {
    const old = existing.get(plan.kip_rk_id)
    const status = !old
      ? 'Baru'
      : old.nama !== plan.nama ||
          old.jenis !== plan.jenis ||
          old.jumlah_iki !== plan.jumlah_iki
        ? 'Berubah'
        : 'Sama'
    return { plan, status, old }
  })
}
