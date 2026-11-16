import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  differenceInCalendarDays,
  format,
  getWeeksInMonth,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
} from 'date-fns'
import { cn } from '@/lib/utils'
import type { Activity } from '@/features/activities/data/schema'
import { buildMonthWeeks } from '../lib/build-month-weeks'
import { getCalendarLayout } from '../lib/calendar-layout'

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

type MonthGridProps = {
  month: Date
  weekOf?: Date | null
  activities: Activity[]
  activitiesByDay: Map<string, Activity[]>
  onSelectDay: (day: Date) => void
  onSelectActivity?: (activity: Activity) => void
  onMoveActivity?: (activity: Activity, deltaDays: number) => void
}

function barTitle(activity: Activity): string {
  const start = format(parseISO(activity.date), 'd MMM yyyy')
  const time = activity.start_time
    ? ` · ${activity.start_time.slice(0, 5)}`
    : ''
  return `${activity.description}${time} · ${start}${activity.end_date ? ` – ${format(parseISO(activity.end_date), 'd MMM yyyy')}` : ''}`
}

export function MonthGrid({
  month,
  weekOf,
  activities,
  activitiesByDay,
  onSelectDay,
  onSelectActivity,
  onMoveActivity,
}: MonthGridProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const measure = () => {
      // Isi kalender boleh memanjang; tinggi minimum tetap mengikuti viewport.
      const rect = grid.getBoundingClientRect()
      const main = grid.closest('main') ?? grid
      const card = grid.parentElement ?? grid
      const inset = grid.closest('[data-slot="sidebar-inset"]') ?? grid
      const bottomSpace =
        parseFloat(getComputedStyle(main).paddingBottom) +
        parseFloat(getComputedStyle(card).borderBottomWidth) +
        parseFloat(getComputedStyle(inset).marginBottom)
      const width = Math.floor(rect.width)
      const height = Math.max(
        0,
        Math.floor(window.innerHeight - rect.top - window.scrollY - bottomSpace)
      )
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height }
      )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    observer.observe(grid.closest('main') ?? grid)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const weekCount = weekOf ? 1 : getWeeksInMonth(month, { weekStartsOn: 1 })
  const layout = getCalendarLayout(size.width, size.height, weekCount)
  const weeks = buildMonthWeeks(month, activities).filter(
    (week) => !weekOf || week.days.some((day) => isSameDay(day, weekOf))
  )
  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const draggingActivity = useRef<Activity | null>(null)
  const draggingStartDay = useRef<Date | null>(null)
  const resetDrag = () => {
    draggingActivity.current = null
    draggingStartDay.current = null
    setDraggingId(null)
    setHoverKey(null)
  }

  return (
    <div
      ref={gridRef}
      data-calendar-grid
      className='flex min-w-0 flex-1 flex-col'
    >
      <div
        className='grid shrink-0 grid-cols-7 border-b text-[10px] font-medium text-muted-foreground sm:text-xs'
        style={{ height: layout.weekdayHeight }}
      >
        {WEEKDAYS.map((day) => (
          <div key={day} className='flex items-center justify-center'>
            {day}
          </div>
        ))}
      </div>
      <div
        className='grid flex-1'
        style={{
          gridTemplateRows: weeks
            .map(
              (week) =>
                `${Math.max(layout.rowMinHeight, layout.dayHeaderHeight + (week.laneCount + (week.overflow.length > 0 ? 1 : 0)) * layout.laneHeight + 8)}px`
            )
            .join(' '),
        }}
      >
        {weeks.map((week) => {
          const columnAt = (event: DragEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect()
            if (rect.width === 0) return 0
            return Math.min(
              6,
              Math.max(
                0,
                Math.floor(((event.clientX - rect.left) / rect.width) * 7)
              )
            )
          }
          const openActivity = (activity: Activity, day: Date) =>
            onSelectActivity ? onSelectActivity(activity) : onSelectDay(day)
          return (
            <div
              key={format(week.days[0], 'yyyy-MM-dd')}
              data-calendar-week
              className='relative min-h-0 min-w-0'
              onDragOver={(event) => {
                if (draggingId === null) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setHoverKey(format(week.days[columnAt(event)], 'yyyy-MM-dd'))
              }}
              onDragLeave={(event) => {
                if (
                  event.relatedTarget &&
                  event.currentTarget.contains(event.relatedTarget as Node)
                )
                  return
                setHoverKey(null)
              }}
              onDrop={(event) => {
                const activity = draggingActivity.current
                const startDay = draggingStartDay.current
                if (!activity || !startDay) return
                event.preventDefault()
                const deltaDays = differenceInCalendarDays(
                  week.days[columnAt(event)],
                  startDay
                )
                resetDrag()
                if (deltaDays !== 0) onMoveActivity?.(activity, deltaDays)
              }}
            >
              <div className='absolute inset-0 grid grid-cols-7'>
                {week.days.map((day, column) => {
                  const key = format(day, 'yyyy-MM-dd')
                  const inMonth = weekOf || isSameMonth(day, month)
                  return (
                    <button
                      type='button'
                      key={key}
                      onClick={() => onSelectDay(day)}
                      aria-label={day.toLocaleDateString('id-ID', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                      aria-description={`${activitiesByDay.get(key)?.length ?? 0} aktivitas. Buka daftar aktivitas tanggal ini.`}
                      className={cn(
                        'flex min-h-0 min-w-0 flex-col items-start border-r border-b text-left transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
                        column === 6 && 'border-r-0',
                        !inMonth && 'text-muted-foreground',
                        hoverKey === key &&
                          draggingId !== null &&
                          'bg-primary/5 ring-2 ring-primary/40 ring-inset'
                      )}
                    >
                      <span
                        className={cn(
                          'ms-0.5 mt-0.5 inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums',
                          layout.compact
                            ? 'size-5'
                            : 'ms-1 mt-1 size-6 text-xs',
                          isToday(day) && 'bg-primary text-primary-foreground'
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className='pointer-events-none absolute inset-0'>
                {week.bars.map((bar) => (
                  <div
                    key={bar.activity.id}
                    role='button'
                    tabIndex={0}
                    draggable={!!onMoveActivity}
                    onDragStart={(event) => {
                      draggingActivity.current = bar.activity
                      draggingStartDay.current = week.days[bar.startCol]
                      setDraggingId(bar.activity.id)
                      event.dataTransfer.effectAllowed = 'move'
                      try {
                        event.dataTransfer.setData(
                          'text/plain',
                          String(bar.activity.id)
                        )
                      } catch {
                        /* Safari may restrict drag data. */
                      }
                    }}
                    onDragEnd={resetDrag}
                    onClick={() =>
                      openActivity(bar.activity, week.days[bar.startCol])
                    }
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return
                      event.preventDefault()
                      openActivity(bar.activity, week.days[bar.startCol])
                    }}
                    title={barTitle(bar.activity)}
                    aria-label={barTitle(bar.activity)}
                    className={cn(
                      'pointer-events-auto absolute flex items-center overflow-hidden text-left leading-none transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      layout.compact
                        ? 'gap-0.5 px-0.5 text-[10px]'
                        : 'gap-1 px-1.5 text-[11px]',
                      onMoveActivity && 'cursor-grab active:cursor-grabbing',
                      bar.continuesBefore ? 'rounded-l-none' : 'rounded-l-md',
                      bar.continuesAfter ? 'rounded-r-none' : 'rounded-r-md',
                      bar.activity.is_done
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300',
                      draggingId === bar.activity.id && 'opacity-40'
                    )}
                    style={{
                      left: `${(bar.startCol / 7) * 100}%`,
                      width: `${((bar.endCol - bar.startCol + 1) / 7) * 100}%`,
                      top:
                        layout.dayHeaderHeight + bar.lane * layout.laneHeight,
                      height: layout.barHeight,
                    }}
                  >
                    <span
                      className={cn(
                        'shrink-0 rounded-full',
                        layout.compact ? 'size-1' : 'size-1.5',
                        bar.activity.is_done ? 'bg-emerald-500' : 'bg-amber-500'
                      )}
                    />
                    <span className='min-w-0 flex-1 truncate'>
                      {!layout.compact &&
                      !bar.isMultiDay &&
                      bar.activity.start_time
                        ? `${bar.activity.start_time.slice(0, 5)} `
                        : ''}
                      {bar.activity.description}
                    </span>
                  </div>
                ))}
                {week.overflow.map((note) => (
                  <button
                    key={note.col}
                    type='button'
                    onClick={() => onSelectDay(week.days[note.col])}
                    aria-label={`Lihat ${note.count} aktivitas lainnya pada ${week.days[note.col].toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`}
                    className={cn(
                      'pointer-events-auto absolute truncate rounded-sm text-left text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      layout.compact
                        ? 'px-0.5 text-[10px]'
                        : 'px-1.5 text-[11px]'
                    )}
                    style={{
                      left: `${(note.col / 7) * 100}%`,
                      width: `${100 / 7}%`,
                      top:
                        layout.dayHeaderHeight +
                        week.laneCount * layout.laneHeight,
                      height: layout.laneHeight,
                    }}
                  >
                    +{note.count} lagi
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
