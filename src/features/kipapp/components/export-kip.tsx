import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import type { Activity } from '@/features/activities/data/schema'
import { usePlans } from '../api/rencana'
import { useKipSync } from '../api/sync'
import { activitiesCsv } from '../lib/csv'
import { prepareKip, previewKip } from '../lib/export'
import { canSend } from '../lib/sync'
import { KipConnection } from './kip-connection'
import { useKipSave } from './use-kip-save'

const actionClass = 'min-h-11 h-auto py-2 text-base whitespace-normal'

export function ExportKip({
  activities,
  guided = false,
  close,
  fileOnly = false,
  onReview,
}: {
  activities: Activity[]
  guided?: boolean
  close: () => void
  fileOnly?: boolean
  onReview?: () => void
}) {
  const { user } = useAuth()
  const plans = usePlans(true)
  const sync = useKipSync(activities)
  const {
    save,
    batch,
    saving,
    status,
    incompatible,
    installed,
    result,
    clearResult,
  } = useKipSave(user?.id ?? '')
  const [all, setAll] = useState(false)
  const [period, setPeriod] = useState('')
  const [reviewPeriod, setReviewPeriod] = useState(false)
  const [connected, setConnected] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusedTrigger = useRef(document.activeElement)
  const finished = activities.filter((a) => a.is_done)
  const unfinished = activities.length - finished.length
  const available =
    !batch && user && !plans.isError && !sync.isLoading ? plans.data : undefined
  const includeAll = all || ((fileOnly || !guided) && sync.isError)
  const candidates = includeAll
    ? finished
    : finished.filter((a) => canSend(sync.statuses.get(a.id)))
  const queue =
    available && user && guided && !includeAll
      ? prepareKip(candidates, available, user.id)
      : null
  const multiple = !!queue && queue.groups.size > 1
  const selected = period
    ? queue?.groups.get(period)
    : multiple
      ? undefined
      : queue?.groups.values().next().value
  const preview =
    !queue && available && user
      ? previewKip(candidates, available, user.id)
      : null
  const data = batch ?? selected?.data ?? preview?.data
  const rows = selected?.rows ?? candidates
  const choosePeriod =
    !!queue?.groups.size && (!selected || (multiple && !reviewPeriod))
  const complete = !!batch && !saving
  const setup =
    !fileOnly &&
    !batch &&
    !!data &&
    !choosePeriod &&
    !sync.isError &&
    (result === 'missing' ||
      result === 'login' ||
      (!connected && installed === null))
  const title =
    fileOnly || includeAll
      ? 'Ekspor berkas KiPApp'
      : complete
        ? '3. Hasil penyimpanan'
        : choosePeriod
          ? '1. Pilih periode'
          : '2. Periksa aktivitas'
  useEffect(() => heading.current?.focus(), [title, setup])

  function download(format: 'csv' | 'json') {
    if (!data) return
    const link = document.createElement('a')
    const csv = format === 'csv'
    const url = URL.createObjectURL(
      new Blob([csv ? activitiesCsv(data) : JSON.stringify(data, null, 2)], {
        type: csv ? 'text/csv;charset=utf-8' : 'application/json',
      })
    )
    link.href = url
    const label = `${data.tahun}-${data.periode}`
    link.download = `aktivitas-kipapp-${label.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}.${format}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    if (fileOnly) close()
  }

  const errors = queue?.errors ?? preview?.errors
  const skipped = finished.length - candidates.length
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close()
      }}
    >
      <DialogContent
        lang='id'
        className='flex max-h-[90dvh] flex-col gap-4 overflow-y-auto p-4 text-base motion-reduce:animate-none sm:max-w-xl sm:p-6'
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          heading.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (
            focusedTrigger.current instanceof HTMLElement &&
            focusedTrigger.current.isConnected
          )
            focusedTrigger.current.focus()
        }}
      >
        <DialogHeader className='text-start'>
          {!fileOnly && !includeAll && (
            <p className='text-sm font-medium'>Sinkronisasi KiPApp</p>
          )}
          <DialogTitle
            ref={heading}
            tabIndex={-1}
            className='text-xl leading-snug'
          >
            {title}
          </DialogTitle>
          <DialogDescription className='text-base'>
            {fileOnly || includeAll
              ? 'Unduhan tidak menyimpan aktivitas ke KiPApp.'
              : choosePeriod
                ? 'Simpan aktivitas dari satu periode setiap kali.'
                : data
                  ? `Periode: ${data.periode} · ${data.tahun}`
                  : 'Periksa aktivitas sebelum menyimpan ke KiPApp.'}
          </DialogDescription>
        </DialogHeader>

        {!batch && unfinished > 0 && (
          <p>
            {unfinished} aktivitas dilewati karena belum ditandai{' '}
            <strong>Selesai</strong>.
          </p>
        )}
        {!batch &&
          !saving &&
          !sync.isLoading &&
          !sync.isError &&
          (fileOnly || !guided) &&
          (skipped > 0 || all) && (
            <label className='flex min-h-11 items-center gap-3'>
              <Checkbox
                className='size-5'
                checked={all}
                onCheckedChange={(checked) => {
                  setAll(checked === true)
                  setReviewPeriod(false)
                }}
              />
              Sertakan juga aktivitas yang sudah tersinkron atau perlu diperiksa
            </label>
          )}
        {choosePeriod ? (
          <form
            className='grid min-w-0 gap-3'
            onSubmit={(event) => {
              event.preventDefault()
              setReviewPeriod(true)
            }}
          >
            <label className='grid min-w-0 gap-2 font-medium'>
              Periode SKP
              <NativeSelect
                required
                className='font-normal'
                value={selected ? period : ''}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value=''>Pilih periode</option>
                {[...queue.groups].map(([label, group]) => (
                  <option key={label} value={label}>
                    {label} ({group.rows.length} aktivitas)
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button type='submit' className={actionClass} disabled={!selected}>
              Lanjut ke pemeriksaan
            </Button>
          </form>
        ) : complete ? (
          <div className='space-y-3 rounded-lg border bg-muted/30 p-4'>
            <p role='status' className='font-medium'>
              {status}
            </p>
            {result === 'review' && (
              <>
                <p>
                  Jangan simpan ulang sebelum memeriksa daftar KiPApp agar tidak
                  membuat duplikat.
                </p>
                {onReview ? (
                  <Button className={actionClass} onClick={onReview}>
                    Periksa di KiPApp
                  </Button>
                ) : (
                  <Button asChild className={actionClass}>
                    <Link to='/rekap-kipapp'>Buka Rekap KiPApp</Link>
                  </Button>
                )}
              </>
            )}
          </div>
        ) : !batch && !fileOnly && guided && sync.isError ? (
          <p role='alert'>
            Status aktivitas belum bisa diperiksa. Tutup jendela ini dan coba
            muat ulang status.
          </p>
        ) : !batch && plans.isError ? (
          <p role='alert'>
            Rencana Kinerja belum bisa dimuat. Tutup jendela ini dan coba lagi.
          </p>
        ) : !batch && !available ? (
          <p role='status'>Memeriksa aktivitas…</p>
        ) : !data ? (
          <p role='status'>
            {fileOnly
              ? 'Belum ada aktivitas yang bisa diunduh. Pastikan isian lengkap dan aktivitas berasal dari satu periode.'
              : 'Belum ada aktivitas yang bisa disimpan ke KiPApp.'}
          </p>
        ) : (
          <>
            {!saving && (
              <>
                <p className='text-lg font-semibold'>
                  {data.activities.length} aktivitas{' '}
                  {fileOnly || includeAll ? 'siap diunduh' : 'siap disimpan'}
                </p>
                <details className='rounded-lg border px-3'>
                  <summary className='min-h-11 cursor-pointer py-2 font-medium'>
                    Lihat daftar aktivitas
                  </summary>
                  <ol className='divide-y'>
                    {data.activities.map((a) => (
                      <li
                        key={a.activity_id}
                        className='space-y-1 py-3 wrap-anywhere'
                      >
                        <strong>{a.kegiatan}</strong>
                        <p>
                          {a.tanggal}
                          {a.tanggalSelesai && ` – ${a.tanggalSelesai}`}
                          {a.jamMulai &&
                            ` · ${a.jamMulai}–${a.jamSelesai}`} · {a.progres}%
                        </p>
                        <p>Rencana Kinerja: {a.rk_name}</p>
                        <p>Capaian: {a.capaian}</p>
                        <p>Bukti: {a.dataDukung}</p>
                      </li>
                    ))}
                  </ol>
                </details>
              </>
            )}
            {!fileOnly && (batch || (!includeAll && !sync.isError)) && (
              <div className='space-y-3'>
                {incompatible && !saving ? (
                  <div className='space-y-3 rounded-lg border bg-muted/30 p-4'>
                    <p>
                      Perbarui ekstensi agar bisa menyimpan aktivitas. Setelah
                      itu, muat ulang RapiBuol dan buka kembali panduan ini.
                    </p>
                    <Button asChild className={actionClass}>
                      <Link
                        to='/help-center'
                        search={{ topik: 'ekstensi-kipapp' }}
                        target='_blank'
                        rel='noopener noreferrer'
                      >
                        Panduan pembaruan ekstensi
                      </Link>
                    </Button>
                  </div>
                ) : setup ? (
                  <KipConnection
                    source='session'
                    disabled={false}
                    setup={{
                      initial:
                        result === 'login' || result === 'missing'
                          ? result
                          : undefined,
                      onConnected: () => {
                        setConnected(true)
                        clearResult()
                      },
                    }}
                  />
                ) : (
                  <>
                    <p role='status'>
                      {saving
                        ? status
                        : installed === undefined && !connected
                          ? 'Sedang memeriksa ekstensi KiPApp…'
                          : 'Pastikan akun KiPApp milik Anda. Aktivitas disimpan sebagai capaian, belum dikirim untuk penilaian.'}
                    </p>
                    {result === 'retry' && <p role='alert'>{status}</p>}
                    <Button
                      type='button'
                      className={`${actionClass} w-full`}
                      data-kip-save
                      disabled={
                        saving ||
                        plans.isFetching ||
                        (installed === undefined && !connected)
                      }
                      onClick={(event) => save(event.currentTarget, data, rows)}
                    >
                      {saving && (
                        <LoaderCircle
                          aria-hidden
                          className='motion-safe:animate-spin'
                        />
                      )}
                      {saving
                        ? 'Menyimpan ke KiPApp…'
                        : `Simpan ${data.activities.length} aktivitas ke KiPApp`}
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {!saving && !complete && !!errors?.length && (
          <details className='rounded-lg border px-3' open={!data || undefined}>
            <summary className='min-h-11 cursor-pointer py-2 font-medium'>
              {errors.length} aktivitas dilewati · Lihat yang perlu diperbaiki
            </summary>
            <p className='pb-2'>
              Perbaiki isian di menu Aktivitas, lalu buka kembali panduan ini.
            </p>
            <ul className='list-disc space-y-2 ps-5 pb-3 wrap-anywhere'>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </details>
        )}
        {!fileOnly &&
          !batch &&
          !choosePeriod &&
          !sync.isError &&
          skipped > 0 && (
            <p>
              {skipped} aktivitas tidak disimpan ulang karena sudah tersinkron,
              berubah, atau perlu diperiksa.
            </p>
          )}
        {!saving && !complete && !choosePeriod && data && (
          <details
            className='border-t pt-2'
            open={fileOnly || includeAll || undefined}
          >
            <summary className='min-h-11 cursor-pointer py-2 font-medium'>
              {fileOnly || includeAll ? 'Unduh berkas' : 'Pilihan lainnya'}
            </summary>
            <div className='flex flex-wrap gap-2'>
              <Button
                variant='outline'
                className={actionClass}
                onClick={() => download('csv')}
              >
                Unduh CSV (Excel)
              </Button>
              <Button
                variant='outline'
                className={actionClass}
                onClick={() => download('json')}
              >
                Unduh JSON
              </Button>
            </div>
          </details>
        )}
        {!saving && (
          <DialogFooter className='flex-col gap-2 sm:flex-row'>
            {multiple && !choosePeriod && !complete && (
              <Button
                variant='outline'
                className={actionClass}
                onClick={() => {
                  setReviewPeriod(false)
                  clearResult()
                }}
              >
                Kembali ke pilihan periode
              </Button>
            )}
            <Button
              variant={result === 'success' ? 'default' : 'outline'}
              className={actionClass}
              onClick={close}
            >
              {result === 'success' ? 'Selesai' : 'Tutup'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
