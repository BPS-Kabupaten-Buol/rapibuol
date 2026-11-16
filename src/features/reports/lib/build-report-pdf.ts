import { PdfBuilder, type PdfAlign } from '../../../lib/pdf.ts'
import {
  REPORT_COLUMN_WEIGHTS,
  type ReportDocInput,
} from './build-report-docx.ts'

const PDF_ALIGNMENTS: PdfAlign[] = [
  'center',
  'center',
  'center',
  'left',
  'right',
  'right',
  'right',
  'left',
  'left',
  'left',
  'center',
]

const TABLE_HEADERS = [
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

/** Menyusun PDF rekap bulanan/triwulanan. */
export function buildReportPdf(input: ReportDocInput): Blob {
  const pdf = new PdfBuilder({ landscape: true })

  pdf.text('REKAPITULASI KEGIATAN PEGAWAI', {
    size: 14,
    bold: true,
    align: 'center',
    gapAfter: 2,
  })
  pdf.text('BPS KABUPATEN BUOL', {
    size: 12,
    bold: true,
    align: 'center',
    gapAfter: 12,
  })

  pdf.text(`Nama      : ${input.employeeName}`, { size: 10, gapAfter: 1 })
  pdf.text(`Periode   : ${input.periodLabel} (${input.kindLabel})`, {
    size: 10,
    gapAfter: 1,
  })
  pdf.text(`Dicetak   : ${input.printedOn}`, { size: 10, gapAfter: 10 })

  if (input.rows.length === 0) {
    pdf.text('Tidak ada kegiatan pada periode ini.', {
      size: 10,
      align: 'center',
      gapAfter: 8,
    })
  } else {
    const rows = [
      TABLE_HEADERS,
      ...input.rows.map((row, index) => [
        String(index + 1),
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
      ]),
    ]

    pdf.table(rows, {
      widths: REPORT_COLUMN_WEIGHTS,
      alignments: PDF_ALIGNMENTS,
      headerRow: true,
      fontSize: 9,
      lineHeight: 12,
      padding: 4,
    })
  }

  pdf.spacer(8)
  pdf.text(
    `Jumlah kegiatan: ${input.summary.total} - Selesai: ${input.summary.done} - Belum: ${input.summary.pending}`,
    { size: 10, gapAfter: 1 }
  )

  if (input.summary.volumes.length > 0) {
    pdf.text(
      `Target / realisasi: ${input.summary.volumes
        .map(
          (volume) => `${volume.total} / ${volume.realization} ${volume.unit}`
        )
        .join(', ')}`,
      { size: 10, gapAfter: 1 }
    )
  }

  pdf.spacer(28)
  pdf.table(
    [
      ['Mengetahui,', `Buol, ${input.printedOn}`],
      ['Kepala BPS Kabupaten Buol', 'Pegawai yang bersangkutan'],
      ['', ''],
      ['', ''],
      ['(............................)', `(${input.employeeName})`],
    ],
    {
      widths: [1, 1],
      alignments: ['center', 'center'],
      headerRow: false,
      borders: false,
      keepTogether: true,
      fontSize: 10,
      lineHeight: 14,
      padding: 0,
    }
  )

  return pdf.toBlob()
}
