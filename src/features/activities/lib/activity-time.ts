import { format, parseISO } from 'date-fns'
import { id } from 'date-fns/locale'

/**
 * Rentang jam aktivitas, atau null kalau aktivitas memang tanpa jam.
 *
 * Dipakai untuk menyembunyikan baris jam, bukan menampilkan "--:--".
 */
export function formatActivityTime(
  start: string | null,
  end: string | null
): string | null {
  if (!start) return end ? `Selesai ${end.slice(0, 5)}` : null

  const from = start.slice(0, 5)
  const to = end?.slice(0, 5)

  return to ? `${from} – ${to}` : from
}

export function formatActivitySchedule(activity: {
  date: string
  end_date: string | null
  start_time: string | null
  end_time: string | null
}): string {
  const dateLabel = (value: string, pattern: string) => {
    const date = parseISO(value)
    return Number.isNaN(date.getTime())
      ? value
      : format(date, pattern, { locale: id })
  }
  const start = activity.start_time?.slice(0, 5)
  const end = activity.end_time?.slice(0, 5)
  if (activity.end_date && activity.end_date > activity.date) {
    const first = dateLabel(activity.date, 'd MMM yyyy')
    const last = dateLabel(activity.end_date, 'd MMM yyyy')
    return `${first}${start ? `, ${start}` : ''} – ${last}${end ? `, ${end}` : ''}`
  }
  const date = dateLabel(activity.date, 'EEEE, d MMM yyyy')
  const time =
    start && end
      ? `${start}–${end}`
      : start
        ? `Mulai ${start}`
        : end
          ? `Selesai ${end}`
          : null
  return time ? `${date} · ${time}` : date
}
