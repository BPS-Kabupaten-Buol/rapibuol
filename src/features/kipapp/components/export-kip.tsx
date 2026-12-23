import { useState } from 'react'
import { CloudUpload, LoaderCircle } from 'lucide-react'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { type Activity } from '@/features/activities/data/schema'
import { usePlans } from '../api/rencana'
import { useKipSync } from '../api/sync'
import { activitiesCsv } from '../lib/csv'
import { prepareKip, previewKip } from '../lib/export'
import { canSend } from '../lib/sync'
import { useKipSave } from './use-kip-save'

export function ExportKip({
  activities,
  reportLabel,
  close,
}: {
  activities: Activity[]
  reportLabel?: string
  close: () => void
}) {
  const { user } = useAuth()
  const plans = usePlans(true)
  const sync = useKipSync(activities)
  const { save, batch, saving, status, incompatible } = useKipSave(
    user?.id ?? ''
  )
  const [all, setAll] = useState(false)
  const remaining = activities.filter((a) => canSend(sync.statuses.get(a.id)))
  const excluded = activities.length - remaining.length
  const fileOnly = all || sync.isError
  const [period, setPeriod] = useState('')
  const candidates = fileOnly ? activities : remaining
  const available =
    !batch && user && !plans.isError && !plans.isFetching && !sync.isLoading
      ? plans.data
      : undefined
  const queue =
    reportLabel && !fileOnly && available && user
      ? prepareKip(candidates, available, user.id)
      : null
  const selected =
    queue?.groups.size === 1
      ? queue.groups.values().next().value
      : queue?.groups.get(period)
  const result =
    queue ??
    (available && user ? previewKip(candidates, available, user.id) : null)
  const data =
    batch ?? (result && 'data' in result ? result.data : selected?.data)
  const rows = selected?.rows ?? candidates
  function download(format: 'csv' | 'json') {
    if (!data) return
    const link = document.createElement('a')
    const csv = format === 'csv'
    link.href = URL.createObjectURL(
      new Blob([csv ? activitiesCsv(data) : JSON.stringify(data, null, 2)], {
        type: csv ? 'text/csv;charset=utf-8' : 'application/json',
      })
    )
    const label = reportLabel ?? `${data.tahun}-${data.periode}`
    link.download = `aktivitas-kipapp-${label.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}.${format}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    close()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close()
      }}
    >
      <DialogContent
        className='flex max-h-[90dvh] flex-col gap-3 overflow-y-auto p-4 sm:max-w-xl sm:p-6'
        showCloseButton={!saving}
      >
        <DialogHeader>
          <DialogTitle>Ekspor aktivitas KiPApp</DialogTitle>
          <DialogDescription>
            {reportLabel
              ? `${activities.length} aktivitas dari laporan ${reportLabel}.`
              : `${activities.length} aktivitas dipilih.`}{' '}
            Tinjau sebelum menyimpan atau mengunduh.
          </DialogDescription>
        </DialogHeader>
        {!batch &&
          !sync.isLoading &&
          (sync.isError ? (
            <p className='text-sm text-destructive' role='alert'>
              Status sinkronisasi tidak tersedia. Hanya unduhan berkas yang
              diizinkan.
            </p>
          ) : (
            excluded > 0 && (
              <div className='space-y-2 text-sm'>
                <p>
                  {remaining.length} belum tersinkron atau gagal. {excluded}{' '}
                  sudah tersinkron, berubah, atau perlu diperiksa dan tidak
                  dikirim ulang.
                </p>
                <label className='flex items-center gap-2'>
                  <input
                    type='checkbox'
                    checked={all}
                    onChange={(e) => setAll(e.target.checked)}
                  />
                  Sertakan semua untuk unduhan berkas saja
                </label>
              </div>
            )
          ))}
        {queue && queue.groups.size > 1 && (
          <label className='grid min-w-0 gap-1 text-sm'>
            Periode SKP yang akan disinkronkan
            <select
              className='h-10 w-full min-w-0 rounded-md border bg-background px-2'
              value={selected ? period : ''}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value=''>Pilih periode SKP</option>
              {[...queue.groups].map(([label, group]) => (
                <option key={label} value={label}>
                  {label} ({group.rows.length})
                </option>
              ))}
            </select>
          </label>
        )}
        {queue && queue.errors.length > 0 && (
          <details className='text-sm' open={!queue.groups.size}>
            <summary className='cursor-pointer font-medium'>
              {queue.errors.length} aktivitas dilewati · Lihat alasannya
            </summary>
            <ul className='mt-2 max-h-40 space-y-1 overflow-auto wrap-anywhere text-muted-foreground'>
              {queue.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </details>
        )}
        {!batch && plans.isError ? (
          <p role='alert'>
            RK gagal dimuat. Periksa koneksi dan migrasi KiPApp di Supabase.
          </p>
        ) : !batch && !result ? (
          <p role='status'>Memeriksa RK…</p>
        ) : !batch && !rows.length ? (
          <p role='status'>
            Tidak ada aktivitas yang aman untuk dikirim ulang. Gunakan Cocokkan
            di Laporan untuk memeriksa KiPApp.
          </p>
        ) : !data && queue ? (
          <p role='status' className='text-sm'>
            {queue.groups.size
              ? 'Pilih satu periode untuk melihat aktivitas yang siap.'
              : 'Belum ada aktivitas yang siap disinkronkan.'}
          </p>
        ) : !data ? (
          <div role='alert' className='space-y-2 text-sm'>
            <strong>
              {reportLabel
                ? 'Lengkapi data di menu Aktivitas atau pilih sebagian aktivitas dari sana.'
                : 'Perbaiki pilihan atau ubah aktivitas sebelum mengunduh.'}
            </strong>
            <ul className='max-h-[45dvh] space-y-2 overflow-y-auto wrap-anywhere text-destructive'>
              {result?.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <strong className='text-sm'>
              Periode SKP: {data.periode} · {data.tahun} ·{' '}
              {data.activities.length} aktivitas
            </strong>
            <ol className='max-h-[44dvh] min-h-32 divide-y overflow-y-auto rounded-md border text-sm'>
              {data.activities.map((a) => (
                <li key={a.activity_id} className='space-y-1 p-3 wrap-anywhere'>
                  <p className='text-xs text-muted-foreground'>
                    {a.tanggal}
                    {a.tanggalSelesai && ` – ${a.tanggalSelesai}`}{' '}
                    {a.jamMulai && `${a.jamMulai}–${a.jamSelesai}`} ·{' '}
                    {a.progres}%
                  </p>
                  <strong>{a.kegiatan}</strong>
                  <p>
                    RK #{a.rk_id}: {a.rk_name}
                  </p>
                  <p>Capaian: {a.capaian}</p>
                  <p>Bukti: {a.dataDukung}</p>
                </li>
              ))}
            </ol>
            {(batch || !fileOnly) && (
              <div className='space-y-2 rounded-md border bg-muted/30 p-3 text-sm'>
                <p role='status' className='text-muted-foreground'>
                  {status ||
                    'Pastikan akun KiPApp milik Anda. Dengan ekstensi v1.13, kegiatan disimpan di latar belakang sebagai capaian SKP, tanpa dikirim untuk penilaian.'}
                </p>
                <Button
                  type='button'
                  className='w-full'
                  data-kip-save
                  disabled={!!batch || incompatible}
                  onClick={(e) => save(e.currentTarget, data, rows)}
                >
                  {saving ? (
                    <LoaderCircle className='animate-spin' />
                  ) : (
                    <CloudUpload />
                  )}
                  {saving ? 'Menyimpan ke KiPApp…' : 'Simpan ke KiPApp'}
                </Button>
              </div>
            )}
          </>
        )}
        <DialogFooter className='grid grid-cols-2 sm:flex'>
          <Button
            variant='outline'
            className='order-last col-span-2 sm:order-first'
            disabled={saving}
            onClick={close}
          >
            Tutup
          </Button>
          <Button
            variant='outline'
            disabled={!data || saving}
            onClick={() => download('json')}
          >
            Unduh JSON
          </Button>
          <Button
            variant='outline'
            disabled={!data || saving}
            onClick={() => download('csv')}
          >
            Unduh CSV (Excel)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
