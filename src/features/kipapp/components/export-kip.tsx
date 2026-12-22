import { useEffect, useRef, useState } from 'react'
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
import { activitiesCsv } from '../lib/csv'
import { type KipBatch, previewKip } from '../lib/export'

const messages = {
  missing:
    'Aktifkan ekstensi RapiBuol untuk KiPApp v1.8 atau lebih baru, lalu muat ulang halaman.',
  busy: 'Ekstensi sedang digunakan. Tunggu proses sebelumnya selesai.',
  login: 'Masuk lewat SSO di tab KiPApp, lalu ulangi dari sini.',
  'no-period': 'Periode SKP tidak tersedia di akun KiPApp ini.',
  'too-large': 'Data melebihi 2 MB. Pilih lebih sedikit aktivitas.',
  unavailable: 'Koneksi terputus. Periksa daftar KiPApp sebelum mencoba lagi.',
  paused: 'Antrean dijeda. Periksa tab KiPApp untuk melanjutkan.',
  unverified:
    'Hasil Save belum pasti. Periksa daftar KiPApp sebelum mengulang.',
  blocked: 'Antrean berhenti. Periksa pesan pada formulir KiPApp.',
}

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
  const [batch, setBatch] = useState<KipBatch | null>(null)
  const result =
    !batch && user && plans.data && !plans.isError && !plans.isFetching
      ? previewKip(activities, plans.data, user.id)
      : null
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const data = batch ?? result?.data

  function save(button: HTMLButtonElement) {
    if (!data || request.current) return
    const id = crypto.randomUUID()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    const total = data.activities.length
    let count = 0
    let timer = window.setTimeout(() => finish(messages.missing), 1800)
    function finish(message: string, keep = false) {
      controller.abort()
      request.current = null
      setSaving(false)
      setStatus(message)
      if (!keep) setBatch(null)
    }
    function receive(event: Event) {
      if (!(event instanceof CustomEvent)) return
      const value = event.detail
      const state = typeof value === 'string' ? value : value?.state
      if (state === 'cancel') return finish('Penyimpanan dibatalkan.')
      if (typeof value?.error === 'string') return finish(value.error)
      if (typeof value === 'object' && value !== null) {
        if (
          !Number.isInteger(value.saved) ||
          value.saved < count ||
          value.saved > total
        )
          return
        count = value.saved
      }
      const progress = `${count}/${total} aktivitas terverifikasi.`
      if (state === 'checking' || state === 'saving') {
        window.clearTimeout(timer)
        timer = window.setTimeout(
          () => finish(`${progress} ${messages.unavailable}`, true),
          120000
        )
        setStatus(`${progress} Jeda Save otomatis di tab KiPApp jika perlu.`)
      } else if (state === 'done' && count === total) {
        finish(`${progress} Belum dikirim untuk penilaian.`, true)
      } else if (Object.prototype.hasOwnProperty.call(messages, state)) {
        const reason = messages[state as keyof typeof messages]
        if (typeof value === 'string') finish(reason)
        else finish(`${progress} ${reason}`, true)
      }
    }
    signal.addEventListener('abort', () => window.clearTimeout(timer))
    window.addEventListener(`rapibuol:kipapp:${id}`, receive, { signal })
    setBatch(data)
    setSaving(true)
    setStatus('Menghubungkan ke ekstensi…')
    button.dispatchEvent(
      new CustomEvent('rapibuol:save-kipapp', {
        bubbles: true,
        detail: { id, payload: JSON.stringify(data) },
      })
    )
  }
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
        {!batch && plans.isError ? (
          <p role='alert'>
            RK gagal dimuat. Periksa koneksi dan migrasi KiPApp di Supabase.
          </p>
        ) : !batch && !result ? (
          <p role='status'>Memeriksa RK…</p>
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
              Periode SKP: {data.periode} · {data.tahun}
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
            <div className='space-y-2 rounded-md border bg-muted/30 p-3 text-sm'>
              <p role='status' className='text-muted-foreground'>
                {status ||
                  'Pastikan akun KiPApp milik Anda. Setelah konfirmasi, tab KiPApp akan terbuka dan menyimpan kegiatan sebagai capaian SKP, tanpa mengirimnya untuk penilaian.'}
              </p>
              <Button
                type='button'
                className='w-full'
                data-kip-save
                disabled={!!batch}
                onClick={(e) => save(e.currentTarget)}
              >
                {saving ? (
                  <LoaderCircle className='animate-spin' />
                ) : (
                  <CloudUpload />
                )}
                {saving ? 'Menyimpan ke KiPApp…' : 'Simpan ke KiPApp'}
              </Button>
            </div>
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
