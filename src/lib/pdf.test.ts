import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PdfBuilder } from './pdf.ts'

const streams = (pdf: string) =>
  [...pdf.matchAll(/\nstream\n([\s\S]*?)\nendstream/g)].map((match) => match[1])

test('landscape tables split oversized rows, retain every line, and repeat headers', async () => {
  const words = Array.from(
    { length: 1200 },
    (_, index) => `item${String(index).padStart(4, '0')}`
  )
  const pdf = await new PdfBuilder({ landscape: true })
    .text('Report title')
    .table(
      [
        ['Date', 'Description', 'Evidence'],
        [
          '15 November 2026',
          words.join(' '),
          `https://example.test/${'abcdefghij'.repeat(40)}/ENDLINK`,
        ],
        ['16 November 2026', 'FINALROW', '-'],
      ],
      { widths: [15, 65, 20], fontSize: 9, lineHeight: 12, padding: 4 }
    )
    .toBlob()
    .text()
  const pages = streams(pdf)
  assert(pages.length >= 3)
  assert.match(pdf, /\/MediaBox \[0 0 842 595\]/)
  for (const word of words)
    assert.equal(pdf.match(new RegExp(word, 'g'))?.length, 1, word)
  assert.match(pdf, /ENDLINK/)
  assert.match(pages[pages.length - 1], /FINALROW/)
  for (const page of pages) {
    assert.match(page, /\(Description\)/)
    for (const match of page.matchAll(/1 0 0 1 ([\d.-]+) ([\d.-]+) Tm/g)) {
      assert(Number(match[1]) >= 40 && Number(match[1]) <= 802)
      assert(Number(match[2]) >= 40 && Number(match[2]) <= 555)
    }
    for (const match of page.matchAll(
      /RG ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) re S/g
    )) {
      assert(Number(match[2]) >= 40, 'row border extends past bottom margin')
    }
  }
})

test('signature table moves intact to the next page when remaining space is too short', async () => {
  const pdf = await new PdfBuilder({ landscape: true })
    .text('REPORT')
    .spacer(450)
    .table([['SIGNATURE TITLE'], ['EMPLOYEE'], [''], ['SIGNED NAME']], {
      widths: [1],
      headerRow: false,
      borders: false,
      keepTogether: true,
      fontSize: 10,
      lineHeight: 14,
      padding: 0,
    })
    .toBlob()
    .text()
  const pages = streams(pdf)
  assert.equal(pages.length, 2)
  assert(!pages[0].includes('SIGNATURE TITLE'))
  assert.match(pages[1], /SIGNATURE TITLE/)
  assert.match(pages[1], /SIGNED NAME/)
})

test('default PDF orientation remains portrait', async () => {
  const pdf = await new PdfBuilder().text('Portrait').toBlob().text()
  assert.match(pdf, /\/MediaBox \[0 0 595 842\]/)
})
