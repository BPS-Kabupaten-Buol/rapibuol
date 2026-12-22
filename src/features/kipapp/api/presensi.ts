import { supabase } from '@/lib/supabase'
import {
  isMissingColumn,
  missingColumnHint,
} from '@/features/activities/lib/schema-column-error'
import {
  parsePresensi,
  presensiActivity,
  type PresensiRow,
} from '../lib/presensi'

export async function previewPresensi(file: File, userId: string) {
  if (file.size > 2 * 1024 * 1024)
    throw new Error('Ukuran berkas maksimal 2 MB.')
  const { tahun, periode, mulai, selesai, rows, repeated } =
    await parsePresensi(await file.text())
  const existing = new Set<string>()
  let offset = 0
  while (true) {
    // Pakai tanggal sumber dalam ID, bukan tanggal aktivitas yang bisa diedit.
    const { data, error, count } = await supabase
      .from('activities')
      .select('external_id', { count: 'exact' })
      .eq('user_id', userId)
      .gte('external_id', `kipapp-presensi:${mulai}T00:00`)
      .lt('external_id', `kipapp-presensi:${selesai}T24:00`)
      .order('external_id')
      .range(offset, offset + 499)
    if (error) throw error
    for (const row of data) existing.add(row.external_id)
    offset += data.length
    if (!data.length || offset >= (count ?? 0)) break
  }
  return { period: `${periode} · ${tahun}`, rows, repeated, existing }
}

export async function savePresensi(rows: PresensiRow[], userId: string) {
  const { error } = await supabase
    .from('activities')
    .insert(rows.map((row) => presensiActivity(row, userId)))
  if (error) throw error
}

export function presensiError(error: unknown) {
  if (error instanceof SyntaxError) return 'JSON tidak valid.'
  if (isMissingColumn(error, 'external_id'))
    return missingColumnHint(
      'external_id',
      'docs/migrations/2026-11-10-activity-external-id.sql'
    )
  if (isMissingColumn(error, 'notes'))
    return missingColumnHint(
      'notes',
      'docs/migrations/2026-11-12-activity-notes.sql'
    )
  if (
    typeof error === 'object' &&
    error &&
    'code' in error &&
    error.code === '23505'
  ) {
    return 'Sebagian log sudah diimpor di sesi lain. Tutup lalu buka ulang impor untuk memperbarui daftar.'
  }
  return error instanceof Error
    ? error.message
    : 'Gagal mengakses aktivitas. Periksa koneksi dan izin akun.'
}
