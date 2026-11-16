import mammoth from 'mammoth'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import {
  REPORT_COLUMN_WEIGHTS,
  buildReportDocx,
  type ReportDocInput,
} from './build-report-docx.ts'
import { buildReportPdf } from './build-report-pdf.ts'
import { buildReport } from './report-period.ts'

test('report totals keep target and realization separate for each unit and count multi-day activities once', () => {
  const activities = [
    {
      id: 1,
      date: '2026-10-30',
      end_date: '2026-11-05',
      volume: 10,
      realization: 4,
      unit: 1,
      is_done: true,
    },
    {
      id: 2,
      date: '2026-11-03',
      end_date: null,
      volume: 5,
      realization: 6,
      unit: 1,
      is_done: false,
    },
    {
      id: 3,
      date: '2026-11-04',
      end_date: null,
      volume: 2,
      unit: 2,
      is_done: false,
    },
    {
      id: 4,
      date: '2026-11-05',
      end_date: null,
      volume: null,
      realization: 3,
      unit: 2,
      is_done: false,
    },
    {
      id: 5,
      date: '2026-12-01',
      end_date: null,
      volume: 100,
      realization: 100,
      unit: 1,
      is_done: true,
    },
  ] as Activity[]
  const report = buildReport(
    activities,
    { start: new Date(2026, 10, 1), end: new Date(2026, 10, 30) },
    (id) => (id === 1 ? 'Dokumen' : 'Kegiatan')
  )
  assert.equal(report.rows.length, 4)
  assert.equal(report.summary.done, 1)
  assert.deepEqual(report.summary.volumes, [
    { unit: 'Dokumen', total: 15, realization: 10 },
    { unit: 'Kegiatan', total: 2, realization: 3 },
  ])
})

test('DOCX and PDF reports retain target, realization, achievement and all eleven columns', async () => {
  const input: ReportDocInput = {
    employeeName: 'Pegawai uji',
    periodLabel: 'November 2026',
    kindLabel: 'Bulanan',
    printedOn: '16 November 2026',
    rows: [
      {
        date: '16 Nov 2026',
        time: '08:00',
        description: 'Pemeriksaan dokumen',
        target: '10',
        realization: '12',
        achievement: '120%',
        unit: 'Dokumen',
        team: 'Tim uji',
        link: '',
        status: 'Belum',
      },
    ],
    summary: {
      total: 1,
      done: 0,
      pending: 1,
      volumes: [{ unit: 'Dokumen', total: 10, realization: 12 }],
    },
  }
  assert.equal(REPORT_COLUMN_WEIGHTS.length, 11)
  assert.equal(
    REPORT_COLUMN_WEIGHTS.reduce((sum, width) => sum + width, 0),
    100
  )
  const docx = await buildReportDocx(input).arrayBuffer()
  const result = await mammoth.extractRawText({ buffer: Buffer.from(docx) })
  for (const text of [
    'Target',
    'Realisasi',
    'Capaian',
    '120%',
    '10 / 12 Dokumen',
  ])
    assert(result.value.includes(text))
  const pdf = Buffer.from(await buildReportPdf(input).arrayBuffer()).toString(
    'ascii'
  )
  for (const text of ['Target', 'Capaian', '120%', '10 / 12 Dokumen'])
    assert(pdf.includes(text))
})
