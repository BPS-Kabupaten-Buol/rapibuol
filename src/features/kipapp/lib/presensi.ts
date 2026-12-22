import { z } from 'zod'
import type { CreateActivityInput } from '../../activities/data/schema.ts'
import { clockTime, isoDate, readRows } from './csv.ts'
import { periodDates } from './rencana.ts'

const packet = z.strictObject({
  version: z.literal(1),
  tahun: z.int().min(2000).max(9999),
  periode: z.string().trim().min(1).max(160),
  presensi: z
    .array(
      z.strictObject({
        tanggal: z.iso.date(),
        jamCatat: z.iso.time({ precision: -1 }),
        deskripsi: z
          .string()
          .trim()
          .min(1)
          .max(4000)
          .refine((s) => !s.includes('\0')),
      })
    )
    .min(1)
    .max(1000),
})

function readPresensiCsv(source: string) {
  const { tahun, periode, rows } = readRows(source, [
    'Tahun',
    'Periode SKP',
    'Tanggal',
    'Jam Catat',
    'Deskripsi',
  ])
  return {
    version: 1,
    tahun,
    periode,
    presensi: rows.map(([, , date, time, deskripsi]) => ({
      tanggal: isoDate(date),
      jamCatat: clockTime(time),
      deskripsi,
    })),
  }
}

export type PresensiRow = {
  externalId: string
  tanggal: string
  jamCatat: string
  deskripsi: string
  attendance: boolean
}

export async function parsePresensi(source: string) {
  const text = source.trimStart()
  const parsed = packet.safeParse(
    text.startsWith('{') ? JSON.parse(text) : readPresensiCsv(text)
  )
  if (!parsed.success) {
    const index = parsed.error.issues[0].path[1]
    throw new Error(
      typeof index === 'number'
        ? `Log ke-${index + 1}: periksa tanggal, jam catat, dan deskripsi.`
        : 'Pilih ekspor Presensi KiPApp berisi 1–1.000 log, bukan berkas RK atau aktivitas.'
    )
  }
  const { tahun, periode, presensi } = parsed.data
  const { mulai, selesai } = periodDates(tahun, periode)
  const encoder = new TextEncoder()
  const rows = await Promise.all(
    presensi.map(async (log, i) => {
      const { tanggal, jamCatat, deskripsi } = log
      if (tanggal < mulai || tanggal > selesai)
        throw new Error(`Log ke-${i + 1}: tanggal di luar periode SKP.`)
      // KiPApp tidak memberi ID. Jam yang sama bisa memuat beberapa pekerjaan.
      const normalized = deskripsi.normalize().replace(/\s+/g, ' ')
      const hash = await crypto.subtle.digest(
        'SHA-256',
        encoder.encode(normalized)
      )
      const key = Array.from(new Uint8Array(hash), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('')
      return {
        ...log,
        externalId: `kipapp-presensi:${tanggal}T${jamCatat}:${key}`,
        attendance: /^(?:presensi|absen) (?:masuk|datang|pulang)[.!]?$/i.test(
          normalized
        ),
      }
    })
  )
  const unique = new Map<string, PresensiRow>()
  for (const row of rows)
    if (!unique.has(row.externalId)) unique.set(row.externalId, row)
  return {
    tahun,
    periode,
    mulai,
    selesai,
    rows: [...unique.values()],
    repeated: rows.length - unique.size,
  }
}

export function presensiActivity(
  row: PresensiRow,
  userId: string
): CreateActivityInput {
  return {
    user_id: userId,
    external_id: row.externalId,
    date: row.tanggal,
    description: row.deskripsi,
    notes: `Presensi BPS · Jam catat ${row.jamCatat}`,
    start_time: null,
    end_time: null,
    end_date: null,
    is_done: false,
    volume: null,
    realization: 0,
    unit: null,
    assignor: null,
    link_bukti_dukung: null,
    coordinates: null,
  }
}
