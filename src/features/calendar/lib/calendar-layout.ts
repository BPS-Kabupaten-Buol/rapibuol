export function getCalendarLayout(
  width: number,
  height: number,
  weeks: number
) {
  const compact = width < 640
  const weekdayHeight = compact ? 28 : 32
  const dayHeaderHeight = compact ? 24 : 32
  const laneHeight = compact ? 18 : 22
  const barHeight = compact ? 16 : 18
  const rowMinHeight = Math.max(
    compact ? 112 : 128,
    (height - weekdayHeight) / weeks
  )
  return {
    compact,
    weekdayHeight,
    dayHeaderHeight,
    laneHeight,
    barHeight,
    rowMinHeight,
  }
}
