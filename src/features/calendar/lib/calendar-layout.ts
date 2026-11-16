export function getCalendarLayout(
  width: number,
  height: number,
  weeks: number
) {
  const compact = width < 640
  const weekdayHeight = Math.min(Math.max(0, height), compact ? 24 : 28)
  const rowMinHeight = Math.max(0, (height - weekdayHeight) / weeks)
  const dayHeaderHeight = Math.min(rowMinHeight, compact ? 20 : 28)
  const laneHeight = compact ? 16 : 20
  const barHeight = compact ? 14 : 18
  const maxLanes = Math.max(
    0,
    Math.min(
      2,
      Math.floor((rowMinHeight - dayHeaderHeight - 4) / laneHeight) - 1
    )
  )
  return {
    compact,
    weekdayHeight,
    dayHeaderHeight,
    laneHeight,
    barHeight,
    rowMinHeight,
    maxLanes,
  }
}
