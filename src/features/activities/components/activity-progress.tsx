import { cn } from '@/lib/utils'
import {
  formatAchievement,
  getActivityAchievement,
  getAchievementLevel,
} from '../lib/activity-achievement'

const PROGRESS_COLORS = {
  yellow: 'bg-yellow-400',
  lime: 'bg-lime-500 dark:bg-lime-400',
  green: 'bg-emerald-600 dark:bg-emerald-400',
}

export function ActivityProgress({
  target,
  realization,
  unitName,
  className,
  variant = 'default',
}: {
  target: number | null | undefined
  realization: number | null | undefined
  unitName?: string | null
  className?: string
  variant?: 'default' | 'detail'
}) {
  if (target == null || target <= 0) return null

  const percentage = getActivityAchievement(target, realization)
  const actualLabel = (realization ?? 0).toLocaleString('id-ID')
  const targetLabel = target?.toLocaleString('id-ID') ?? '-'
  const percentageLabel = formatAchievement(percentage)
  const level = getAchievementLevel(percentage)

  return (
    <div
      className={cn(
        'min-w-0',
        variant === 'detail' ? 'flex flex-col gap-1.5' : 'space-y-1.5',
        className
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs',
          variant === 'detail' && 'order-last'
        )}
      >
        <span className='min-w-0 [overflow-wrap:anywhere] text-muted-foreground'>
          {actualLabel}
          {variant === 'detail' ? ' dari ' : ' / '}
          {targetLabel}
          {unitName ? ` ${unitName}` : ''}
        </span>
        <span className='shrink-0 font-medium text-foreground tabular-nums'>
          {percentageLabel}
        </span>
      </div>
      {percentage !== null && (
        <div
          role='progressbar'
          aria-label='Capaian aktivitas'
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, percentage)}
          aria-valuetext={`${percentageLabel}, realisasi ${actualLabel} dari target ${targetLabel}${unitName ? ` ${unitName}` : ''}`}
          className='h-1.5 overflow-hidden rounded-full bg-muted'
        >
          <div
            className={cn(
              'h-full rounded-full',
              variant === 'detail'
                ? 'bg-primary'
                : level && PROGRESS_COLORS[level]
            )}
            style={{ width: `${Math.min(100, percentage)}%` }}
          />
        </div>
      )}
    </div>
  )
}
