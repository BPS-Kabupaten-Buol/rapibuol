export function getActivityAchievement(
  target: number | null | undefined,
  realization: number | null | undefined
): number | null {
  if (target == null || !Number.isFinite(target) || target <= 0) return null
  const actual = realization ?? 0
  if (!Number.isFinite(actual) || actual < 0) return null
  const percentage = (actual / target) * 100
  return Number.isFinite(percentage) ? Number(percentage.toFixed(1)) : null
}

export function formatAchievement(percentage: number | null): string {
  return percentage === null
    ? '-'
    : `${percentage.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
}

export function getAchievementLevel(percentage: number | null) {
  if (percentage === null || !Number.isFinite(percentage) || percentage < 0)
    return null
  if (percentage < 50) return 'yellow'
  if (percentage < 100) return 'lime'
  return 'green'
}

export function hasReachedActivityTarget(
  target: number | null | undefined,
  realization: number | null | undefined
): boolean {
  return (
    target != null &&
    Number.isFinite(target) &&
    target > 0 &&
    realization != null &&
    Number.isFinite(realization) &&
    realization >= target
  )
}
