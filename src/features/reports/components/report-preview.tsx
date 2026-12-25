import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  REPORT_COLUMN_WEIGHTS,
  type ReportDocInput,
  type ReportDocRow,
} from '../lib/build-report-docx'

function hasValue(value: string) {
  const trimmed = value.trim()
  return trimmed !== '' && trimmed !== '-'
}

function getEvidenceHref(value: string) {
  if (!/^https?:\/\/\S+$/i.test(value)) return null

  try {
    return new URL(value).href
  } catch {
    return null
  }
}

function ReportActivityCard({ row }: { row: ReportDocRow }) {
  const evidence = row.link.trim()
  const evidenceHref = getEvidenceHref(evidence)
  const details = [
    ['Target', row.target],
    ['Realisasi', row.realization],
    ['Capaian', row.achievement],
    ['Satuan', row.unit],
    ['Tim', row.team],
  ].filter(([, value]) => hasValue(value))

  return (
    <li className='min-w-0'>
      <Card className='gap-0 p-4 shadow-none sm:p-5'>
        <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
          <p className='text-sm font-medium wrap-anywhere text-muted-foreground'>
            {row.date}
            {hasValue(row.time) && ` · ${row.time}`}
          </p>
          <Badge
            variant={row.status === 'Selesai' ? 'default' : 'secondary'}
            className='max-w-full text-sm wrap-anywhere whitespace-normal'
          >
            <span className='sr-only'>Status: </span>
            {row.status}
          </Badge>
        </div>
        <h3 className='mt-2 text-lg leading-snug font-semibold wrap-anywhere'>
          {row.description}
        </h3>
        {details.length > 0 && (
          <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 text-base sm:grid-cols-3 lg:grid-cols-5'>
            {details.map(([label, value]) => (
              <div key={label} className='min-w-0'>
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='mt-0.5 font-medium wrap-anywhere'>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {evidenceHref ? (
          <Button
            asChild
            variant='link'
            className='mt-1 min-h-11 self-start px-0 text-base underline'
          >
            <a
              href={evidenceHref}
              target='_blank'
              rel='noopener noreferrer'
              aria-label={`Buka bukti dukung untuk ${row.description} (tab baru)`}
            >
              Buka bukti dukung
            </a>
          </Button>
        ) : hasValue(evidence) ? (
          <p className='mt-3 text-sm wrap-anywhere whitespace-pre-wrap'>
            <span className='font-medium'>Bukti dukung:</span> {evidence}
          </p>
        ) : null}
      </Card>
    </li>
  )
}

export function ReportPreview({
  input,
  isLoading,
  isError,
  onRetry,
}: {
  input: ReportDocInput
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  const headers = [
    'No',
    'Tanggal',
    'Waktu',
    'Uraian Kegiatan',
    'Target',
    'Realisasi',
    'Capaian',
    'Satuan',
    'Tim',
    'Bukti Dukung',
    'Status',
  ]
  const message = isLoading
    ? 'Memuat kegiatan laporan...'
    : isError
      ? 'Kegiatan gagal dimuat. Coba lagi untuk menampilkan laporan.'
      : input.rows.length === 0
        ? 'Tidak ada kegiatan pada periode ini.'
        : null
  const volumeSummary = input.summary.volumes
    .map((volume) => `${volume.total} / ${volume.realization} ${volume.unit}`)
    .join(', ')

  return (
    <section
      aria-label='Pratinjau laporan'
      className='min-w-0 rounded-xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6 print:rounded-none print:border-0 print:bg-white print:p-0 print:text-slate-950 print:shadow-none'
    >
      <header className='print:text-center'>
        <h1 className='text-xl leading-tight font-bold tracking-tight print:text-lg print:tracking-normal print:uppercase'>
          Rekapitulasi Kegiatan Pegawai
        </h1>
        <p className='mt-1 text-sm text-muted-foreground print:text-inherit'>
          BPS Kabupaten Buol
        </p>
      </header>

      <dl className='mt-6 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 print:grid-cols-2'>
        {[
          ['Nama', input.employeeName],
          ['Periode', input.periodLabel],
          ['Jenis', input.kindLabel],
          ['Dicetak', input.printedOn],
        ].map(([label, value]) => (
          <div
            key={label}
            className='grid min-w-0 grid-cols-[4rem_minmax(0,1fr)] gap-2'
          >
            <dt className='text-muted-foreground print:font-medium print:text-inherit'>
              {label}
            </dt>
            <dd className='min-w-0 font-medium wrap-anywhere print:font-normal'>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {!isLoading && !isError && (
        <div className='mt-6 space-y-3 print:hidden'>
          <dl className='grid grid-cols-3 gap-2 sm:gap-3'>
            {[
              ['Jumlah kegiatan', input.summary.total],
              ['Selesai', input.summary.done],
              ['Belum', input.summary.pending],
            ].map(([label, value]) => (
              <div
                key={label}
                className='min-w-0 rounded-lg bg-muted p-2 sm:p-3'
              >
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='mt-1 text-xl font-semibold wrap-anywhere tabular-nums'>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {volumeSummary && (
            <p className='text-sm wrap-anywhere text-muted-foreground'>
              <span className='font-medium text-card-foreground'>
                Target / realisasi:
              </span>{' '}
              {volumeSummary}
            </p>
          )}
        </div>
      )}

      {message ? (
        <div
          role={isError ? 'alert' : 'status'}
          className='mt-6 rounded-lg border border-dashed px-4 py-10 text-center text-sm print:border-slate-300'
        >
          <p>{message}</p>
          {isError && (
            <Button
              className='mt-4 min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid print:hidden'
              onClick={onRetry}
            >
              Coba lagi
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className='mt-6 print:hidden'>
            <h2 className='mb-3 text-base font-semibold'>Daftar kegiatan</h2>
            <ol role='list' className='space-y-3'>
              {input.rows.map((row, index) => (
                <ReportActivityCard key={index} row={row} />
              ))}
            </ol>
          </div>

          <div className='mt-6 hidden print:block'>
            <table
              aria-label='Tabel kegiatan laporan'
              className='w-full table-fixed border-collapse text-[10px] [&_td]:border [&_td]:border-slate-300 [&_td]:px-1 [&_td]:py-1 [&_td]:align-top [&_td]:[overflow-wrap:anywhere] [&_th]:border [&_th]:border-slate-300 [&_th]:px-1 [&_th]:py-1 [&_th]:text-left'
            >
              <colgroup>
                {REPORT_COLUMN_WEIGHTS.map((width, index) => (
                  <col key={index} style={{ width: `${width}%` }} />
                ))}
              </colgroup>
              <thead className='bg-slate-100'>
                <tr>
                  {headers.map((header) => (
                    <th key={header} scope='col'>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {input.rows.map((row, index) => (
                  <tr key={index}>
                    {[
                      index + 1,
                      row.date,
                      row.time,
                      row.description,
                      row.target,
                      row.realization,
                      row.achievement,
                      row.unit,
                      row.team,
                      row.link || '-',
                      row.status,
                    ].map((value, cell) => (
                      <td key={cell}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!isLoading && !isError && (
        <div className='mt-6 hidden space-y-2 border-t border-slate-200 pt-4 text-sm wrap-anywhere print:block'>
          <p>
            Jumlah kegiatan: <strong>{input.summary.total}</strong> · Selesai:{' '}
            {input.summary.done} · Belum: {input.summary.pending}
          </p>
          {volumeSummary && <p>Target / realisasi: {volumeSummary}</p>}
        </div>
      )}

      <div className='print-avoid-break mt-10 hidden grid-cols-2 gap-10 text-center text-sm print:grid'>
        <div className='min-w-0 [overflow-wrap:anywhere]'>
          <p>Mengetahui,</p>
          <p>Kepala BPS Kabupaten Buol</p>
          <p className='mt-16'>...............................</p>
        </div>
        <div className='min-w-0 [overflow-wrap:anywhere]'>
          <p>Buol, {input.printedOn}</p>
          <p>Pegawai yang bersangkutan</p>
          <p className='mt-16'>{input.employeeName}</p>
        </div>
      </div>
    </section>
  )
}
