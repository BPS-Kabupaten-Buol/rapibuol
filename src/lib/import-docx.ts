import mammoth from 'mammoth'

export interface ParsedActivityRow {
  date: string
  startTime: string | null
  endTime: string | null
  description: string
  coordinates?: string
}

export interface ImportResult {
  success: boolean
  data: ParsedActivityRow[]
  errors: string[]
}

function parseTimeRange(timeStr: string): {
  startTime: string | null
  endTime: string | null
} {
  const cleaned = timeStr.replace(/\s+/g, '').trim()

  if (!cleaned) {
    return { startTime: null, endTime: null }
  }

  if (cleaned.includes('-')) {
    const [start, end] = cleaned.split('-')
    return {
      startTime: start && start.match(/\d+:\d+/) ? start : null,
      endTime: end && end.match(/\d+:\d+/) ? end : null,
    }
  }

  if (cleaned.includes('s/d')) {
    const parts = cleaned.split('s/d')
    return {
      startTime: parts[0] && parts[0].match(/\d+:\d+/) ? parts[0] : null,
      endTime: parts[1] && parts[1].match(/\d+:\d+/) ? parts[1] : null,
    }
  }

  if (cleaned.match(/\d+:\d+/)) {
    return { startTime: cleaned, endTime: null }
  }

  return { startTime: null, endTime: null }
}

const MONTH_NAMES: Record<string, number> = {
  januari: 1,
  februari: 2,
  maret: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  agustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  agu: 8,
  agt: 8,
  sep: 9,
  okt: 10,
  nov: 11,
  des: 12,
}

function toIsoDate(year: string, month: string, day: string): string {
  const yearNumber = Number(year)
  const monthNumber = Number(month)
  const dayNumber = Number(day)

  if (!year || !Number.isFinite(yearNumber)) return ''
  if (monthNumber < 1 || monthNumber > 12) return ''
  if (dayNumber < 1 || dayNumber > 31) return ''

  const date = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber))
  if (
    date.getUTCFullYear() !== yearNumber ||
    date.getUTCMonth() !== monthNumber - 1 ||
    date.getUTCDate() !== dayNumber
  ) {
    return ''
  }

  return `${yearNumber}-${String(monthNumber).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`
}

function parseDate(dateStr: string): string {
  const cleaned = dateStr.trim()
  if (!cleaned) return ''

  const isoMatch = cleaned.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (isoMatch) {
    const iso = toIsoDate(isoMatch[1], isoMatch[2], isoMatch[3])
    if (iso) return iso
  }

  // Dokumen BPS memakai dd/mm/yyyy atau dd-mm-yyyy.
  const numericMatch = cleaned.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (numericMatch) {
    const iso = toIsoDate(numericMatch[3], numericMatch[2], numericMatch[1])
    if (iso) return iso
  }

  // "5 Januari 2024"
  const namedMatch = cleaned.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/)
  if (namedMatch) {
    const month = MONTH_NAMES[namedMatch[2].toLowerCase()]
    if (month) {
      const iso = toIsoDate(namedMatch[3], String(month), namedMatch[1])
      if (iso) return iso
    }
  }

  return ''
}

function isValidDate(dateStr: string): boolean {
  return /\d{4}-\d{2}-\d{2}/.test(dateStr)
}

function isCoordinateOnly(text: string): boolean {
  // Check if text is only coordinates (latitude, longitude pattern)
  return /^-?\d+\.\d+\s*,\s*\d+\.\d+/.test(text.trim())
}

function shouldSkipDescription(description: string): boolean {
  // Skip rows dengan deskripsi "Buat kehadiran/Presensi"
  const normalizedDesc = description.toLowerCase().trim()
  return (
    normalizedDesc === 'buat kehadiran/presensi' ||
    normalizedDesc === 'buat kehadiran / presensi' ||
    normalizedDesc === 'kehadiran' ||
    normalizedDesc === 'presensi'
  )
}

function extractTableData(htmlContent: string): ParsedActivityRow[] {
  const data: ParsedActivityRow[] = []
  const doc = new DOMParser().parseFromString(htmlContent, 'text/html')
  let lastDate = ''

  for (const table of doc.querySelectorAll('table')) {
    const rows = table.querySelectorAll('tr')

    if (rows.length < 2) continue

    rows.forEach((row, rowIndex) => {
      if (rowIndex === 0) return

      const cells = row.querySelectorAll('td, th')

      if (cells.length === 0) return

      const cellTexts = Array.from(cells, (cell) =>
        (cell.textContent ?? '').trim()
      )

      // Skip rows that only contain coordinates
      if (cellTexts.length === 1 && isCoordinateOnly(cellTexts[0])) {
        // Try to attach coordinates to last entry
        if (data.length > 0 && !data[data.length - 1].coordinates) {
          data[data.length - 1].coordinates = cellTexts[0]
        }
        return
      }

      // Skip empty or invalid rows
      if (cellTexts.length < 3) return

      let date = ''
      let time = ''
      let description = ''
      let coordinates = ''

      // Parse based on number of cells
      if (cellTexts.length >= 5) {
        // Full format: Date | Assignee | Time | Description | Coordinates
        date = parseDate(cellTexts[0])
        time = cellTexts[2]
        description = cellTexts[3]
        coordinates = cellTexts[4] || ''
      } else if (cellTexts.length === 4) {
        // Format: Date | Time | Description | Coordinates
        date = parseDate(cellTexts[0])
        time = cellTexts[1]
        description = cellTexts[2]
        coordinates = cellTexts[3] || ''
      } else if (cellTexts.length === 3) {
        // Check if first cell is a date
        const potentialDate = parseDate(cellTexts[0])
        if (isValidDate(potentialDate)) {
          // Format: Date | Time | Description
          date = potentialDate
          time = cellTexts[1]
          description = cellTexts[2]
        } else {
          // Format: Time | Description | Coordinates (continuation from last date)
          time = cellTexts[0]
          description = cellTexts[1]
          coordinates = cellTexts[2]
          date = lastDate
        }
      }

      // Update last known date
      if (isValidDate(date)) {
        lastDate = date
      } else if (!lastDate) {
        lastDate = new Date().toISOString().split('T')[0]
      }

      // Skip rows without description or with only coordinates
      if (
        !description ||
        description.length === 0 ||
        isCoordinateOnly(description) ||
        shouldSkipDescription(description)
      ) {
        return
      }

      const { startTime, endTime } = parseTimeRange(time)

      // Final check before adding
      if (!shouldSkipDescription(description)) {
        data.push({
          date: lastDate,
          startTime,
          endTime,
          description,
          coordinates: coordinates || undefined,
        })
      }
    })
  }

  return data
}

function extractLineData(htmlContent: string): ParsedActivityRow[] {
  const data: ParsedActivityRow[] = []
  const lines = htmlContent
    .split('\n')
    .map((line) => line.replace(/<[^>]*>/g, '').trim())
    .filter((line) => line.length > 0)

  let currentDate = ''

  for (const line of lines) {
    const dateMatch = line.match(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/)
    if (dateMatch) {
      currentDate = parseDate(dateMatch[0])
      continue
    }

    const timeMatches = line.match(/\d{1,2}:\d{2}/g)
    if (timeMatches && timeMatches.length > 0) {
      const { startTime, endTime } = parseTimeRange(timeMatches.join('-'))
      const desc = line
        .replace(/\d{1,2}:\d{2}/g, '')
        .replace(/[^\w\s-]/g, '')
        .trim()

      if (desc && desc.length > 0 && !shouldSkipDescription(desc)) {
        data.push({
          date: currentDate || new Date().toISOString().split('T')[0],
          startTime,
          endTime,
          description: desc,
        })
      }
    }
  }

  return data
}

export async function parseDocxFromBuffer(
  buffer: ArrayBuffer
): Promise<ImportResult> {
  const result: ImportResult = {
    success: false,
    data: [],
    errors: [],
  }

  try {
    let htmlContent = ''

    try {
      const mammothResult = await mammoth.convertToHtml({ arrayBuffer: buffer })
      htmlContent = mammothResult.value

      if (mammothResult.messages && mammothResult.messages.length > 0) {
        const ignoredWarnings = ['w:tblPrEx', 'tblPrEx']
        const warnings = mammothResult.messages
          .filter(
            (m) =>
              m.type === 'warning' &&
              !ignoredWarnings.some((w) => m.message.includes(w))
          )
          .map((m) => m.message)
        if (warnings.length > 0) {
          result.errors.push(...warnings)
        }
      }
    } catch (mammothError) {
      result.errors.push(
        `Failed to convert DOCX: ${mammothError instanceof Error ? mammothError.message : 'Unknown error'}`
      )
      return result
    }

    if (!htmlContent || !htmlContent.trim()) {
      result.errors.push('Document is empty or could not be read')
      return result
    }

    let parsedData: ParsedActivityRow[] = []

    const tableData = extractTableData(htmlContent)
    if (tableData.length > 0) {
      parsedData = tableData
    } else {
      const lineData = extractLineData(htmlContent)
      if (lineData.length > 0) {
        parsedData = lineData
      }
    }

    if (parsedData.length === 0) {
      result.errors.push(
        'No valid data found. Make sure the document contains a table or formatted dates and times.'
      )
    }

    result.data = parsedData
    result.success = parsedData.length > 0
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error occurred'
    result.errors.push(`Error processing document: ${errorMessage}`)
  }

  return result
}

export async function parseDocxFromFile(file: File): Promise<ImportResult> {
  try {
    const buffer = await file.arrayBuffer()
    return parseDocxFromBuffer(buffer)
  } catch (error) {
    return {
      success: false,
      data: [],
      errors: [
        `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ],
    }
  }
}

export function convertParsedToActivityInput(
  parsed: ParsedActivityRow,
  userId: string
): {
  description: string
  date: string
  end_date: string | null
  start_time: string | null
  end_time: string | null
  volume: number | null
  realization: number
  unit: number | null
  assignor: number | null
  is_done: boolean
  user_id: string
  link_bukti_dukung: string | null
  coordinates: string | null
} {
  return {
    description: parsed.description,
    date: parsed.date,
    end_date: null,
    start_time: parsed.startTime,
    end_time: parsed.endTime,
    volume: null,
    realization: 0,
    unit: null,
    assignor: null,
    is_done: false,
    user_id: userId,
    link_bukti_dukung: null,
    coordinates: parsed.coordinates || null,
  }
}
