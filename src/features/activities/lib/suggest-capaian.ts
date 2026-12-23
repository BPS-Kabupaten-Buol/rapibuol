const targetFormat = new Intl.NumberFormat('id-ID', {
  maximumSignificantDigits: 21,
})

export function suggestCapaian(
  description: string,
  target: number | null,
  unitName?: string
) {
  const activity = description.trim()
  if (!activity) return ''

  const unit = unitName?.trim()
  const result =
    target != null && unit
      ? `${targetFormat.format(target)} ${unit}`
      : '100 persen'
  return `Telah dilaksanakan kegiatan ${activity} dengan baik hingga tuntas ${result}`
}
