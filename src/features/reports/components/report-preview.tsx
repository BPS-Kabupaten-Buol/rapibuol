import { Button } from '@/components/ui/button'
import {
  REPORT_COLUMN_WEIGHTS,
  type ReportDocInput,
} from '../lib/build-report-docx'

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

  return (
    <section
      aria-label='Pratinjau laporan'
      className='min-w-0 rounded-xl border bg-white p-4 text-slate-950 shadow-sm sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none'
    >
      <header className='text-center'>
        <h1 className='text-lg font-bold uppercase'>
          Rekapitulasi Kegiatan Pegawai
        </h1>
        <p className='mt-1 text-sm'>BPS Kabupaten Buol</p>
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
            <dt className='font-medium'>{label}</dt>
            <dd className='min-w-0 [overflow-wrap:anywhere]'>{value}</dd>
          </div>
        ))}
      </dl>

      {message ? (
        <div
          role={isError ? 'alert' : 'status'}
          className='mt-6 rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm'
        >
          <p>{message}</p>
          {isError && (
            <Button
              className='mt-4 min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 focus-visible:outline-solid'
              onClick={onRetry}
            >
              Coba lagi
            </Button>
          )}
        </div>
      ) : (
        <>
          <ol className='mt-6 divide-y divide-slate-200 @5xl/content:hidden print:hidden'>
            {input.rows.map((row, index) => (
              <li key={index} className='py-5 first:pt-0'>
                <div className='flex items-start justify-between gap-4'>
                  <h2 className='min-w-0 text-sm leading-relaxed font-semibold [overflow-wrap:anywhere]'>
                    <span className='mr-2 text-slate-600'>{index + 1}.</span>
                    {row.description}
                  </h2>
                  <span className='shrink-0 text-sm font-medium'>
                    {row.status}
                  </span>
                </div>
                <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3'>
                  {[
                    ['Tanggal', row.date],
                    ['Waktu', row.time],
                    ['Target', row.target],
                    ['Realisasi', row.realization],
                    ['Capaian', row.achievement],
                    ['Satuan', row.unit],
                    ['Tim', row.team],
                  ].map(([label, value]) => (
                    <div key={label} className='min-w-0'>
                      <dt className='text-xs text-slate-600'>{label}</dt>
                      <dd className='mt-1 [overflow-wrap:anywhere]'>{value}</dd>
                    </div>
                  ))}
                  <div className='col-span-full min-w-0'>
                    <dt className='text-xs text-slate-600'>Bukti dukung</dt>
                    <dd className='mt-1 [overflow-wrap:anywhere]'>
                      {row.link || '-'}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>

          <div
            role='region'
            aria-label='Tabel kegiatan laporan'
            tabIndex={0}
            className='mt-6 hidden max-w-full overflow-x-auto rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-slate-950 focus-visible:outline-solid @5xl/content:block print:block print:overflow-visible'
          >
            <table className='w-full min-w-[64rem] table-fixed border-collapse text-sm print:min-w-0 print:text-[10px] [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_td]:[overflow-wrap:anywhere] print:[&_td]:px-1 print:[&_td]:py-1 [&_th]:border [&_th]:border-slate-300 [&_th]:px-3 [&_th]:py-3 [&_th]:text-left print:[&_th]:px-1 print:[&_th]:py-1'>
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
        <div className='mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm [overflow-wrap:anywhere]'>
          <p>
            Jumlah kegiatan: <strong>{input.summary.total}</strong> · Selesai:{' '}
            {input.summary.done} · Belum: {input.summary.pending}
          </p>
          {input.summary.volumes.length > 0 && (
            <p>
              Target / realisasi:{' '}
              {input.summary.volumes
                .map(
                  (volume) =>
                    `${volume.total} / ${volume.realization} ${volume.unit}`
                )
                .join(', ')}
            </p>
          )}
        </div>
      )}

      <div className='print-avoid-break mt-10 grid gap-10 text-center text-sm sm:grid-cols-2 print:grid-cols-2'>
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
