import mammoth from 'mammoth'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DocxBuilder } from './docx.ts'

test('Mammoth reads application-generated DOCX with Unicode and table content', async () => {
  const blob = new DocxBuilder()
    .paragraph('Rekap kegiatan café & data <uji>')
    .table(
      [
        [{ text: 'Tanggal' }, { text: 'Uraian Kegiatan' }],
        [{ text: '14 November 2026' }, { text: 'Pemeriksaan 12 dokumen' }],
      ],
      { widths: [2000, 7638], headerRow: true }
    )
    .toBlob()
  const result = await mammoth.convertToHtml({
    buffer: Buffer.from(await blob.arrayBuffer()),
  })
  assert.match(result.value, /Rekap kegiatan café &amp; data &lt;uji&gt;/)
  assert.match(result.value, /<table>/)
  assert.match(result.value, /Pemeriksaan 12 dokumen/)
  assert(!result.messages.some((message) => message.type === 'error'))
})

test('landscape DOCX keeps proportional columns within page margins and long text intact', async () => {
  const description = 'Pemeriksaan dokumen panjang '.repeat(300)
  const blob = new DocxBuilder({ landscape: true })
    .table(
      [
        [{ text: 'Tanggal' }, { text: 'Uraian Kegiatan' }, { text: 'Status' }],
        [
          { text: '15 November 2026' },
          { text: description },
          { text: 'Selesai' },
        ],
      ],
      { widths: [15, 70, 15], headerRow: true }
    )
    .toBlob()
  const buffer = Buffer.from(await blob.arrayBuffer())
  const xml = buffer.toString('utf8')
  assert.match(xml, /<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"\/>/)
  const widths = [...xml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((match) =>
    Number(match[1])
  )
  assert.equal(
    widths.reduce((sum, width) => sum + width, 0),
    16838 - 1134 * 2
  )
  assert(widths.every((width) => width > 0))
  assert.match(xml, /<w:tblHeader\/>/)
  assert(!xml.includes('w:cantSplit'))
  const result = await mammoth.extractRawText({ buffer })
  assert(result.value.includes(description))
  assert(!result.messages.some((message) => message.type === 'error'))
})
