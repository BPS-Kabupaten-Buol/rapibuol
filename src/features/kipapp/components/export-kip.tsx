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
import { activitiesCsv } from '../lib/csv'
import { previewKip } from '../lib/export'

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
  const result =
    user && plans.data && !plans.isError && !plans.isFetching
      ? previewKip(activities, plans.data, user.id)
      : null
  const data = result?.data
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
        if (!open) close()
      }}
    >
      <DialogContent className='max-h-[90dvh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>Ekspor aktivitas KiPApp</DialogTitle>
          <DialogDescription>
            {reportLabel
              ? `${activities.length} aktivitas dari laporan ${reportLabel}.`
              : `${activities.length} aktivitas dipilih.`}{' '}
            Unduhan ini tidak mengirim data ke KiPApp.
          </DialogDescription>
        </DialogHeader>
        {plans.isError ? (
          <p role='alert'>
            RK gagal dimuat. Periksa koneksi dan migrasi KiPApp di Supabase.
          </p>
        ) : !result ? (
          <p role='status'>Memeriksa RK…</p>
        ) : !data ? (
          <div role='alert' className='space-y-2 text-sm'>
            <strong>
              {reportLabel
                ? 'Lengkapi data di menu Aktivitas atau pilih sebagian aktivitas dari sana.'
                : 'Perbaiki pilihan atau ubah aktivitas sebelum mengunduh.'}
            </strong>
            <ul className='max-h-[45dvh] space-y-2 overflow-y-auto wrap-anywhere text-destructive'>
              {result.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <strong className='text-sm'>
              Periode SKP: {data.periode} · {data.tahun}
            </strong>
            <ol className='max-h-[48dvh] divide-y overflow-y-auto rounded-md border text-sm'>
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
                  {a.dataDukung && <p>Bukti: {a.dataDukung}</p>}
                </li>
              ))}
            </ol>
          </>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={close}>
            Tutup
          </Button>
          <Button
            variant='outline'
            disabled={!data}
            onClick={() => download('json')}
          >
            Unduh JSON
          </Button>
          <Button disabled={!data} onClick={() => download('csv')}>
            Unduh CSV (Excel)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
