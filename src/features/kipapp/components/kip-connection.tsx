import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { Link } from '@tanstack/react-router'
import { CloudDownload, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const choices = z.object({
  year: z.int(),
  years: z.array(z.int().min(2000).max(9999)).max(100),
  periods: z.array(z.string().min(1).max(160)).max(100),
})
const messages = {
  login: 'Masuk lewat SSO, lalu coba lagi.',
  missing:
    'Aktifkan ekstensi di profil browser ini, lalu muat ulang RapiBuol. Periksa versi di Settings → Ekstensi KiPApp.',
  busy: 'Pengambilan lain sedang berjalan. Coba lagi sebentar.',
  unavailable:
    'Data KiPApp belum dapat dibaca. Periksa koneksi atau gunakan berkas.',
  empty: 'Tidak ada data pada periode ini.',
  'no-period': 'Periode tidak tersedia. Muat ulang daftar periode.',
}

type SourceProps = { disabled: boolean } & (
  | {
      source: 'presensi' | 'rk' | 'reconcile'
      onPreview: (input?: File) => void
    }
  | {
      source: 'session'
      onPreview?: never
      onDetected?: (detected: boolean) => void
      setup?: {
        initial?: 'login' | 'missing'
        onConnected: () => void
      }
    }
)

export function KipConnection(props: SourceProps) {
  const { source, disabled, onPreview } = props
  const sessionOnly = source === 'session'
  const setup = sessionOnly ? props.setup : undefined
  const [status, setStatus] = useState<
    keyof typeof messages | 'checking' | 'connected' | undefined
  >(setup?.initial)
  const [list, setList] = useState<z.infer<typeof choices>>()
  const [period, setPeriod] = useState('')
  const request = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  const busy = disabled || status === 'checking'

  function fetchFromKip(button: HTMLButtonElement | HTMLSelectElement) {
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    const id = crypto.randomUUID()
    const channel = `rapibuol:kipapp:${id}`
    const selected = button.dataset.kipPeriod
    setStatus('checking')
    let timer = window.setTimeout(() => finish('missing'), 1800)
    function finish(state?: keyof typeof messages | 'connected') {
      controller.abort()
      if (props.source === 'session' && state === 'missing')
        props.onDetected?.(false)
      setStatus(state)
      if (state === 'connected') setup?.onConnected()
    }
    function receive(event: Event) {
      if (!(event instanceof CustomEvent)) return
      const data = event.detail
      if (data === 'checking') {
        if (props.source === 'session') props.onDetected?.(true)
        window.clearTimeout(timer)
        timer = window.setTimeout(() => finish('unavailable'), 50000)
        return
      }
      if (data === 'cancel') return finish()
      if (sessionOnly && data === 'connected') return finish('connected')
      if (data === 'empty' && source === 'reconcile' && selected && list) {
        finish()
        onPreview(
          new File(
            [
              JSON.stringify({
                version: 1,
                tahun: list.year,
                periode: selected,
                kegiatan: [],
              }),
            ],
            'kegiatan-kipapp.json'
          )
        )
        return
      }
      if (typeof data === 'string') {
        if (data === 'connected') return finish('missing')
        return finish(
          Object.prototype.hasOwnProperty.call(messages, data)
            ? (data as keyof typeof messages)
            : 'unavailable'
        )
      }
      if (sessionOnly) return finish('unavailable')
      if (!selected) {
        const options = choices.safeParse(data)
        if (!options.success || !options.data.years.includes(options.data.year))
          return finish('unavailable')
        setList(options.data)
        setPeriod('')
        return finish()
      }
      if (
        !list ||
        data?.tahun !== list.year ||
        data?.periode !== selected ||
        !Array.isArray(
          data[
            source === 'rk'
              ? 'rencana_kinerja'
              : source === 'reconcile'
                ? 'kegiatan'
                : 'presensi'
          ]
        )
      )
        return finish('unavailable')
      finish()
      // Gunakan pemeriksaan ukuran, skema, dan duplikat yang sama dengan impor berkas.
      onPreview(
        new File([JSON.stringify(data)], `${source}-kipapp.json`, {
          type: 'application/json',
        })
      )
    }
    signal.addEventListener('abort', () => window.clearTimeout(timer))
    window.addEventListener(channel, receive, { signal })
    button.dispatchEvent(
      new CustomEvent('rapibuol:check-kipapp', { detail: id, bubbles: true })
    )
  }

  function resetPreview() {
    if (input.current) input.current.value = ''
    onPreview?.()
    setStatus(undefined)
  }

  return (
    <>
      <div
        className={`space-y-3 rounded-md border bg-muted/30 p-3 ${setup ? 'text-base' : 'text-sm'}`}
      >
        {setup && (
          <p role='status'>
            {status === 'missing'
              ? 'Ekstensi belum ditemukan. Pasang atau aktifkan di Chrome, Edge, atau Brave pada laptop, lalu muat ulang RapiBuol dan buka kembali panduan ini.'
              : status === 'login'
                ? 'Masuk dengan akun BPS di tab baru. Setelah itu kembali ke RapiBuol dan pilih Periksa koneksi lagi.'
                : status === 'checking'
                  ? 'Sedang memeriksa koneksi KiPApp…'
                  : status
                    ? 'Belum bisa terhubung ke KiPApp. Tunggu sebentar, lalu periksa lagi.'
                    : 'Periksa apakah browser ini sudah siap terhubung ke KiPApp. Belum ada aktivitas yang disimpan.'}
          </p>
        )}
        {setup && status === 'missing' && (
          <Button asChild className='min-h-11 w-full text-base'>
            <Link
              to='/help-center'
              search={{ topik: 'ekstensi-kipapp' }}
              target='_blank'
              rel='noopener noreferrer'
            >
              Buka panduan pemasangan
            </Link>
          </Button>
        )}
        {setup && status === 'login' && (
          <Button asChild className='min-h-11 w-full text-base'>
            <a
              href='https://kipapp.bps.go.id/'
              target='_blank'
              rel='noopener noreferrer'
            >
              Masuk ke KiPApp
            </a>
          </Button>
        )}
        {list && (
          <div className='grid grid-cols-[auto_minmax(0,1fr)] gap-2'>
            <label className='grid gap-1'>
              Tahun
              <select
                className='h-9 rounded-md border bg-background px-2'
                data-kip-source={source}
                disabled={busy}
                value={list.year}
                onChange={(e) => {
                  resetPreview()
                  setPeriod('')
                  setList({
                    ...list,
                    year: Number(e.target.value),
                    periods: [],
                  })
                  fetchFromKip(e.currentTarget)
                }}
              >
                {list.years.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </label>
            <label className='grid min-w-0 gap-1'>
              Periode SKP
              <select
                className='h-9 w-full min-w-0 rounded-md border bg-background px-2'
                value={period}
                disabled={busy || !list.periods.length}
                onChange={(e) => {
                  resetPreview()
                  setPeriod(e.target.value)
                }}
              >
                <option value=''>
                  {list.periods.length ? 'Pilih periode' : 'Tidak ada periode'}
                </option>
                {list.periods.map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <Button
          type='button'
          size={setup ? 'default' : 'sm'}
          className={
            setup
              ? 'h-auto min-h-11 w-full py-2 text-base whitespace-normal'
              : undefined
          }
          variant={
            setup && status !== 'missing' && status !== 'login'
              ? 'default'
              : 'outline'
          }
          data-kip-source={sessionOnly ? undefined : source}
          data-kip-year={list?.year}
          disabled={busy}
          onClick={(e) => {
            resetPreview()
            fetchFromKip(e.currentTarget)
          }}
        >
          {setup && status === 'checking' ? (
            <>
              <LoaderCircle aria-hidden className='motion-safe:animate-spin' />{' '}
              Memeriksa koneksi…
            </>
          ) : list ? (
            'Muat ulang periode'
          ) : setup && status ? (
            'Periksa koneksi lagi'
          ) : (
            'Cek koneksi KiPApp'
          )}
        </Button>
        {list && (
          <Button
            className='w-full'
            type='button'
            size='sm'
            disabled={busy || !period}
            data-kip-source={source}
            data-kip-year={list.year}
            data-kip-period={period}
            onClick={(e) => {
              resetPreview()
              fetchFromKip(e.currentTarget)
            }}
          >
            <CloudDownload /> Ambil dari KiPApp
          </Button>
        )}
        {!setup && (
          <p role='status' className='text-muted-foreground'>
            {status === 'checking' ? (
              <>
                <LoaderCircle className='mr-1 inline size-4 animate-spin' />
                Membaca KiPApp di latar belakang…
              </>
            ) : status === 'connected' ? (
              'Terhubung. Sesi KiPApp aktif.'
            ) : status ? (
              messages[status]
            ) : sessionOnly ? (
              'Belum diperiksa. Pengecekan membuka tab sementara tanpa mengambil kegiatan.'
            ) : list ? (
              'Periksa pratinjau sebelum menyimpan.'
            ) : (
              'Hubungkan untuk memilih periode dan mengambil data tanpa berkas.'
            )}
          </p>
        )}
        {!setup && status === 'login' && (
          <a
            className='font-medium underline'
            href='https://kipapp.bps.go.id/'
            target='_blank'
            rel='noopener noreferrer'
          >
            Masuk ke KiPApp
          </a>
        )}
      </div>
      {!sessionOnly && source !== 'reconcile' && (
        <label className='grid gap-2 text-sm'>
          Atau pilih berkas CSV / JSON
          <Input
            ref={input}
            type='file'
            aria-label={
              source === 'rk' ? 'Berkas RK KiPApp' : 'Berkas Presensi BPS'
            }
            accept='.csv,text/csv,.json,application/json'
            disabled={busy}
            onChange={(e) => {
              setStatus(undefined)
              setList(undefined)
              setPeriod('')
              onPreview(e.currentTarget.files?.[0])
            }}
          />
        </label>
      )}
    </>
  )
}
