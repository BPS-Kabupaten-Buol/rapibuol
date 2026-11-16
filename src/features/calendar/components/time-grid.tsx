import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react'
import { differenceInCalendarDays, format, isToday, parseISO } from 'date-fns'
import { id } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import type { Activity } from '@/features/activities/data/schema'
import { formatActivityTime } from '@/features/activities/lib/activity-time'
import { buildCalendarWeeks } from '../lib/build-month-weeks'
import {
  buildTimeGridDays,
  formatGridTime,
  getTimeGridScrollTop,
} from '../lib/build-time-grid'

function activityColor(activity: Activity) {
  return activity.is_done
    ? 'bg-emerald-200 text-emerald-950 hover:bg-emerald-300 dark:bg-emerald-800 dark:text-white'
    : 'bg-amber-200 text-amber-950 hover:bg-amber-300 dark:bg-amber-800 dark:text-white'
}

function stickyTimeLabel(activity: Activity): string | null {
  const start = activity.start_time?.slice(0, 5)
  const end = activity.end_time?.slice(0, 5)
  if (!start && !end) return null
  const first = parseISO(activity.date)
  const last = parseISO(activity.end_date ?? activity.date)
  if (differenceInCalendarDays(last, first) > 0) {
    const from = `${format(first, 'd MMM', { locale: id })}${start ? ` ${start}` : ''}`
    const to = `${format(last, 'd MMM', { locale: id })}${end ? ` ${end}` : ''}`
    return `${from} – ${to}`
  }
  return formatActivityTime(activity.start_time, activity.end_time)
}

export function TimeGrid({
  days,
  activities,
  onSelectDay,
  onSelectActivity,
  onMoveActivity,
  loading = false,
}: {
  days: Date[]
  activities: Activity[]
  onSelectDay: (day: Date) => void
  onSelectActivity: (activity: Activity) => void
  onMoveActivity?: (activity: Activity, deltaDays: number) => void
  loading?: boolean
}) {
  const columns = buildTimeGridDays(days, activities)
  const stickyIds = new Set(
    columns.flatMap((column) => column.allDay.map((activity) => activity.id))
  )
  const [sticky] = buildCalendarWeeks(
    [days],
    activities.filter((activity) => stickyIds.has(activity.id))
  )
  const scrollRef = useRef<HTMLDivElement>(null)
  const allDayRef = useRef<HTMLDivElement>(null)
  const focused = useRef(false)
  useEffect(() => {
    const container = scrollRef.current
    if (!container || loading || focused.current) return
    const focusTime = () => {
      if (focused.current || container.clientHeight <= 0) return
      const hourHeight = parseFloat(
        getComputedStyle(container).getPropertyValue('--hour-height')
      )
      const now = new Date()
      container.scrollTop = getTimeGridScrollTop(
        now.getHours() * 60 + now.getMinutes(),
        hourHeight,
        Math.max(
          0,
          container.clientHeight - 56 - (allDayRef.current?.offsetHeight ?? 0)
        )
      )
      focused.current = true
    }
    const observer = new ResizeObserver(focusTime)
    observer.observe(container)
    focusTime()
    return () => observer.disconnect()
  }, [loading])
  const dragging = useRef<{ activity: Activity; day: Date } | null>(null)
  const [hoverDay, setHoverDay] = useState<string | null>(null)
  const template = {
    gridTemplateColumns: `var(--time-gutter) repeat(${days.length}, minmax(0, 1fr))`,
  }
  const focus =
    'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset'
  const dateLabel = (day: Date) =>
    day.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  const title = (activity: Activity, day: Date) =>
    `${activity.description}, ${dateLabel(day)}${stickyTimeLabel(activity) ? `, ${stickyTimeLabel(activity)}` : ''}${activity.end_date ? `, sampai ${activity.end_date}` : ''}`
  const dragProps = (activity: Activity, day: Date) => ({
    draggable: !!onMoveActivity && days.length > 1,
    onDragStart: (event: DragEvent<HTMLButtonElement>) => {
      dragging.current = { activity, day }
      event.dataTransfer.effectAllowed = 'move'
      try {
        event.dataTransfer.setData('text/plain', String(activity.id))
      } catch {
        /* Browser dapat membatasi data drag. */
      }
    },
    onDragEnd: () => {
      dragging.current = null
      setHoverDay(null)
    },
  })
  const dropProps = (day: Date) => ({
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (!dragging.current || !onMoveActivity) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      setHoverDay(format(day, 'yyyy-MM-dd'))
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      const source = dragging.current
      if (!source || !onMoveActivity) return
      event.preventDefault()
      const delta = differenceInCalendarDays(day, source.day)
      dragging.current = null
      setHoverDay(null)
      if (delta) onMoveActivity(source.activity, delta)
    },
  })
  const stickyDayAt = (event: DragEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const gutter = parseFloat(
      getComputedStyle(event.currentTarget).getPropertyValue('--time-gutter')
    )
    const column = Math.floor(
      ((event.clientX - rect.left - gutter) /
        Math.max(1, rect.width - gutter)) *
        days.length
    )
    return days[Math.max(0, Math.min(days.length - 1, column))]
  }
  return (
    <div
      data-time-grid
      ref={scrollRef}
      className='flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain [--hour-height:48px] [--time-gutter:36px] sm:[--hour-height:60px] sm:[--time-gutter:56px]'
    >
      <div
        className='sticky top-0 z-30 grid h-14 shrink-0 border-b bg-card'
        style={template}
      >
        <div className='flex items-end justify-center pb-2 text-[9px] text-muted-foreground sm:text-xs'>
          Jam
        </div>
        {columns.map(({ day }) => (
          <button
            key={day.toISOString()}
            type='button'
            className={cn(
              'flex h-full min-w-0 flex-col items-center justify-center gap-1 border-l py-1 hover:bg-muted/50',
              focus
            )}
            aria-label={`Lihat aktivitas ${dateLabel(day)}`}
            onClick={() => onSelectDay(day)}
          >
            <span className='text-[10px] text-muted-foreground sm:text-xs'>
              {format(day, 'EEE', { locale: id })}
            </span>
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full text-xs font-medium sm:size-7 sm:text-sm',
                isToday(day) && 'bg-primary text-primary-foreground'
              )}
            >
              {format(day, 'd')}
            </span>
          </button>
        ))}
      </div>
      {sticky && sticky.bars.length > 0 && (
        <div
          ref={allDayRef}
          className='sticky top-14 z-20 grid shrink-0 border-b bg-card py-0.5 [--sticky-row-height:40px] sm:[--sticky-row-height:44px]'
          style={{
            ...template,
            gridTemplateRows: `repeat(${sticky.laneCount}, var(--sticky-row-height))${sticky.overflow.length ? ' 24px' : ''}`,
          }}
          onDragOver={(event) =>
            dropProps(stickyDayAt(event)).onDragOver(event)
          }
          onDrop={(event) => dropProps(stickyDayAt(event)).onDrop(event)}
        >
          {days.map((day, column) => (
            <div
              key={day.toISOString()}
              aria-hidden='true'
              className={cn(
                'min-w-0 border-l',
                hoverDay === format(day, 'yyyy-MM-dd') && 'bg-primary/5'
              )}
              style={{ gridColumn: column + 2, gridRow: '1 / -1' }}
            />
          ))}
          {sticky.bars.map((bar) => {
            const activity = bar.activity
            const day = days[bar.startCol]
            const time = stickyTimeLabel(activity)
            return (
              <button
                key={activity.id}
                data-sticky-activity={activity.id}
                {...dragProps(activity, day)}
                type='button'
                title={title(activity, day)}
                aria-label={title(activity, day)}
                className={cn(
                  'relative z-10 mx-0.5 flex h-9 min-w-0 flex-col justify-center self-center overflow-hidden rounded px-0.5 text-left text-[10px] sm:h-10 sm:px-1 sm:text-xs',
                  bar.continuesBefore && 'rounded-l-none',
                  bar.continuesAfter && 'rounded-r-none',
                  activityColor(activity),
                  focus
                )}
                style={{
                  gridColumn: `${bar.startCol + 2} / ${bar.endCol + 3}`,
                  gridRow: bar.lane + 1,
                }}
                onClick={() => onSelectActivity(activity)}
              >
                <span className='block w-full truncate'>
                  {activity.description}
                </span>
                {time && (
                  <span className='block w-full truncate text-[9px] tabular-nums sm:text-[10px]'>
                    {time}
                  </span>
                )}
              </button>
            )
          })}
          {sticky.overflow.map(({ col, count }) => (
            <button
              key={col}
              type='button'
              className={cn(
                'relative z-10 mx-0.5 min-w-0 truncate text-left text-[10px] text-muted-foreground sm:text-xs',
                focus
              )}
              style={{ gridColumn: col + 2, gridRow: sticky.laneCount + 1 }}
              aria-label={`Lihat ${count} aktivitas lainnya, ${dateLabel(days[col])}`}
              onClick={() => onSelectDay(days[col])}
            >
              +{count} lagi
            </button>
          ))}
        </div>
      )}
      {!loading &&
        !columns.some(
          (column) => column.allDay.length || column.timed.length
        ) && (
          <p
            role='status'
            className='border-b px-3 py-2 text-xs text-muted-foreground'
          >
            Belum ada aktivitas pada periode ini. Gunakan tombol tambah untuk
            membuat aktivitas.
          </p>
        )}
      <div
        className='grid shrink-0'
        style={{ ...template, height: 'calc(24 * var(--hour-height))' }}
      >
        <div
          aria-hidden='true'
          className='relative text-[9px] text-muted-foreground tabular-nums sm:text-[11px]'
        >
          {Array.from({ length: 24 }, (_, hour) => (
            <span
              key={hour}
              className={cn(
                'absolute right-1 sm:right-2',
                hour > 0 && '-translate-y-1/2'
              )}
              style={{ top: `calc(${hour} * var(--hour-height))` }}
            >
              {formatGridTime(hour * 60)}
            </span>
          ))}
        </div>
        {columns.map(({ day, timed }) => (
          <div
            key={day.toISOString()}
            {...dropProps(day)}
            className={cn(
              'relative min-w-0 border-l',
              hoverDay === format(day, 'yyyy-MM-dd') && 'bg-primary/5'
            )}
          >
            <div
              aria-hidden='true'
              className='pointer-events-none absolute inset-0 grid grid-rows-24'
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <div key={hour} className='border-t'>
                  <div className='h-1/2 border-b border-dashed border-border/50' />
                </div>
              ))}
            </div>
            {timed.map((segment) => (
              <button
                key={segment.activity.id}
                {...dragProps(segment.activity, day)}
                type='button'
                title={title(segment.activity, day)}
                aria-label={`${title(segment.activity, day)}, ${formatGridTime(segment.startMinute)} sampai ${formatGridTime(segment.endMinute)}`}
                onClick={() => onSelectActivity(segment.activity)}
                className={cn(
                  'absolute z-10 overflow-hidden rounded p-0.5 text-left align-top select-none sm:px-1',
                  activityColor(segment.activity),
                  focus
                )}
                style={
                  {
                    top: `calc(${segment.topMinute / 60} * var(--hour-height))`,
                    height: `calc(${(segment.bottomMinute - segment.topMinute) / 60} * var(--hour-height) - 2px)`,
                    left: `${(segment.column * 100) / segment.columns}%`,
                    width: `calc(${100 / segment.columns}% - 1px)`,
                  } as CSSProperties
                }
              >
                <span className='block truncate text-[8px] leading-[8px] tabular-nums sm:text-[10px] sm:leading-[10px]'>
                  {formatGridTime(segment.startMinute)}
                  <span
                    className={days.length === 1 ? undefined : 'max-sm:hidden'}
                  >
                    –{formatGridTime(segment.endMinute)}
                  </span>
                </span>
                <span className='line-clamp-3 block text-[10px] leading-[10px] font-medium break-words sm:text-xs sm:leading-3'>
                  {segment.activity.description}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
