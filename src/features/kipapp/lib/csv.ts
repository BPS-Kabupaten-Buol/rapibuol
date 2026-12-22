import type { KipActivity } from './export.ts'
import type { Plan } from './rencana.ts'

const planHeaders = [
  'Tahun',
  'Periode SKP',
  'ID RK',
  'Rencana Kinerja',
  'Jenis',
  'Jumlah IKI',
]
const activityHeaders = [
  'Tahun',
  'Periode SKP',
  'ID Aktivitas',
  'ID RK',
  'Rencana Kinerja',
  'Tanggal',
  'Tanggal Selesai',
  'Jam Mulai',
  'Jam Selesai',
  'Kegiatan',
  'Capaian',
  'Progres (%)',
  'Data Dukung',
]

// Jangan biarkan Excel menjalankan teks sebagai rumus atau membulatkan ID.
const protect = /^(?:['\t\r\n]|\s*[=+\-@＝＋－＠]|0\d+$|\d{16,}$)/
function csvLine(values: (string | number | null)[]) {
  return values
    .map((value) => {
      const text = String(value ?? '')
      const prefix = protect.test(text) ? "'" : ''
      return `"${prefix}${text.replace(/"/g, '""')}"`
    })
    .join(';')
}

type Period = { tahun: number; periode: string }

export function plansCsv(
  file: Period & {
    rencana_kinerja: Pick<Plan, 'kip_rk_id' | 'nama' | 'jenis' | 'jumlah_iki'>[]
  }
) {
  return (
    '\uFEFF' +
    [
      csvLine(planHeaders),
      ...file.rencana_kinerja.map((r) =>
        csvLine([
          file.tahun,
          file.periode,
          r.kip_rk_id,
          r.nama,
          r.jenis,
          r.jumlah_iki,
        ])
      ),
    ].join('\r\n')
  )
}

export function activitiesCsv(file: Period & { activities: KipActivity[] }) {
  return (
    '\uFEFF' +
    [
      csvLine(activityHeaders),
      ...file.activities.map((r) =>
        csvLine([
          file.tahun,
          file.periode,
          r.activity_id,
          r.rk_id,
          r.rk_name,
          r.tanggal,
          r.tanggalSelesai,
          r.jamMulai,
          r.jamSelesai,
          r.kegiatan,
          r.capaian,
          String(r.progres).replace('.', ','),
          r.dataDukung,
        ])
      ),
    ].join('\r\n')
  )
}

export function readRows(source: string, headers: string[]) {
  source = source.replace(/^\uFEFF/, '').trimStart()
  const separator = source.split(/[\r\n]/, 1)[0].includes(';') ? ';' : ','
  const rows: string[][] = []
  let order: number[] | undefined
  let fields: string[] = []
  // Kolom berkutip boleh memuat pemisah, tanda kutip ganda, dan baris baru.
  const token =
    separator === ';'
      ? /(?:"((?:[^"]|"")*)"|([^";\r\n]*))(;|\r\n?|\n|$)/y
      : /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n?|\n|$)/y
  while (true) {
    const hit = token.exec(source)
    if (!hit)
      throw new Error(
        `CSV tidak valid di baris ${rows.length + 2}. Periksa tanda kutip.`
      )
    const value = hit[1] === undefined ? hit[2] : hit[1].replace(/""/g, '"')
    fields.push(
      value.startsWith("'") && protect.test(value.slice(1))
        ? value.slice(1)
        : value
    )
    if (fields.length > headers.length)
      throw new Error('Kolom CSV berlebih. Periksa jenis berkas dan pemisah.')
    if (hit[3] === separator) continue
    if (fields.length > 1 || fields[0].trim()) {
      if (!order) {
        const names = fields.map((name) => name.trim().toLowerCase())
        order = headers.map((h) => names.indexOf(h.toLowerCase()))
        if (order.includes(-1))
          throw new Error(`Kolom CSV wajib: ${headers.join(', ')}.`)
      } else {
        if (fields.length !== headers.length)
          throw new Error(`Baris ${rows.length + 2}: kolom CSV tidak lengkap.`)
        if (rows.length >= 1000)
          throw new Error('Maksimal 1.000 baris per berkas.')
        rows.push(order.map((index) => fields[index]))
      }
    }
    if (!hit[3]) break
    fields = []
  }
  if (!rows.length) throw new Error('CSV tidak berisi data.')
  const [year, period] = rows[0]
  if (
    !/^\d{4}$/.test(year) ||
    !period.trim() ||
    rows.some((r) => r[0] !== year || r[1] !== period)
  ) {
    throw new Error('Gunakan satu tahun dan periode SKP yang sama per berkas.')
  }
  return { tahun: Number(year), periode: period, rows }
}

export function readPlansCsv(source: string) {
  const { tahun, periode, rows } = readRows(source, planHeaders)
  const rencana_kinerja = rows.map(([, , kip_rk_id, nama, jenis, count]) => ({
    kip_rk_id,
    nama,
    jenis,
    jumlah_iki: /^\d+$/.test(count) ? Number(count) : NaN,
  }))
  return { version: 1, tahun, periode, rencana_kinerja }
}

export function isoDate(value: string) {
  const date = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  return date
    ? `${date[3]}-${date[2].padStart(2, '0')}-${date[1].padStart(2, '0')}`
    : value
}

export function clockTime(value: string) {
  if (!value) return null
  const time = /^(\d{1,2})[:.](\d{2})(?::00)?$/.exec(value)
  return time ? `${time[1].padStart(2, '0')}:${time[2]}` : value
}

export function readActivitiesCsv(source: string) {
  const { tahun, periode, rows } = readRows(source, activityHeaders)
  const activities = rows.map(
    ([
      ,
      ,
      activity_id,
      rk_id,
      rk_name,
      start,
      end,
      from,
      to,
      kegiatan,
      capaian,
      progress,
      link,
    ]) => ({
      activity_id,
      rk_id,
      rk_name,
      tanggal: isoDate(start),
      tanggalSelesai: end ? isoDate(end) : null,
      jamMulai: clockTime(from),
      jamSelesai: clockTime(to),
      kegiatan,
      capaian,
      progres: /^\d+(?:[.,]\d+)?$/.test(progress)
        ? Number(progress.replace(',', '.'))
        : NaN,
      dataDukung: link || null,
    })
  )
  return { version: 1, tahun, periode, activities }
}
