import { z } from 'zod'
import { format, isValid, parse } from 'date-fns'
import { id } from 'date-fns/locale'

const row = z.strictObject({
  kip_rk_id: z.string().regex(/^\d{1,32}$/),
  nama: z.string().trim().min(1).max(4000),
  jenis: z.enum(['Utama', 'Tambahan']),
  jumlah_iki: z.int().nonnegative().max(2147483647),
})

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

export function parsePlans(json: string, userId: string): Plan[] {
  const parsed = fileSchema.safeParse(JSON.parse(json))
  if (!parsed.success)
    throw new Error(
      'Gunakan berkas JSON Ekspor RK KiP App versi 1 berisi 1–1.000 RK.'
    )
  const { tahun, periode, rencana_kinerja } = parsed.data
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
  if (
    new Set(rencana_kinerja.map((r) => r.kip_rk_id)).size !==
    rencana_kinerja.length
  ) {
    throw new Error('Ada ID RK ganda dalam berkas. Ekspor ulang dari KiP App.')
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

export function covers(plan: Plan, start: string, end: string | null) {
  const last = end || start
  return plan.mulai <= start && start <= last && last <= plan.selesai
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
