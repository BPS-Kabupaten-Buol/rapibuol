import { useId, useMemo } from 'react'
import { type Table } from '@tanstack/react-table'
import {
  Users,
  Link2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Circle,
  CheckCircle2,
  Calendar,
  CalendarPlus,
  Copy,
  GripVertical,
  MapPin,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useIsMobile } from '@/hooks/use-mobile'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePlans } from '@/features/kipapp/api/rencana'
import { type Team } from '@/features/teams/api/teams'
import { type Unit } from '@/features/units/api/units'
import { type Activity } from '../data/schema'
import { useActivityDrag, type ActivityMove } from '../hooks/use-activity-drag'
import { formatActivitySchedule } from '../lib/activity-time'
import { getActivityCalendarUrl } from '../lib/google-calendar-link'
import { useActivities } from './activities-provider'
import { ActivityDoneToggle } from './activity-done-toggle'
import { ActivityProgress } from './activity-progress'
import { SubtaskSummary } from './subtask-summary'

interface ActivitiesCardsProps {
  table: Table<Activity>
  teams: Team[]
  units: Unit[]
  renderSync: (activity: Activity) => React.ReactNode
  onMove: (move: ActivityMove) => void
}

function calcDuration(start: string | null, end: string | null): string | null {
  if (!start || !end) return null
  try {
    const [h1, m1] = start.split(':').map(Number)
    const [h2, m2] = end.split(':').map(Number)
    const mins = h2 * 60 + m2 - (h1 * 60 + m1)
    if (mins <= 0) return null
    const h = Math.floor(mins / 60)
    const m = mins % 60
    if (h === 0) return `${m}m`
    return m === 0 ? `${h} jam` : `${h} jam ${m}m`
  } catch {
    return null
  }
}

// ─── Card Actions ────────────────────────────────────────────────────────────

function CardActions({
  activity,
  unitName,
  teamName,
}: {
  activity: Activity
  unitName?: string | null
  teamName?: string | null
}) {
  const { setOpen, setCurrentRow, setDuplicateFrom, toggleDone } =
    useActivities()
  const isMobile = useIsMobile()
  const calendarUrl = getActivityCalendarUrl(activity, { unitName, teamName })

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className={cn(
            'h-8 w-8 shrink-0 rounded-full transition-opacity focus:opacity-100',
            isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          )}
        >
          <MoreHorizontal className='h-4 w-4 text-muted-foreground' />
          <span className='sr-only'>Buka menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuItem
          className='cursor-pointer'
          onClick={() => toggleDone(activity)}
        >
          {activity.is_done ? (
            <>
              <Circle className='mr-2 h-4 w-4 text-amber-500' />
              Tandai Belum Selesai
            </>
          ) : (
            <>
              <CheckCircle2 className='mr-2 h-4 w-4 text-emerald-500' />
              Tandai Selesai
            </>
          )}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className='cursor-pointer'
          onClick={() => {
            setCurrentRow(activity)
            setOpen('update')
          }}
        >
          <Pencil className='mr-2 h-4 w-4' />
          Ubah Aktivitas
        </DropdownMenuItem>
        <DropdownMenuItem
          className='cursor-pointer'
          onClick={() => {
            setDuplicateFrom(activity)
            setOpen('create')
          }}
        >
          <Copy className='mr-2 h-4 w-4' />
          Duplikat
        </DropdownMenuItem>
        {calendarUrl && (
          <DropdownMenuItem asChild className='cursor-pointer'>
            <a
              href={calendarUrl}
              target='_blank'
              rel='noopener noreferrer'
              onClick={(event) => event.stopPropagation()}
            >
              <CalendarPlus className='mr-2 h-4 w-4 text-blue-500' />
              Tambah ke Google Calendar
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className='cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive'
          onClick={() => {
            setCurrentRow(activity)
            setOpen('delete')
          }}
        >
          <Trash2 className='mr-2 h-4 w-4' />
          Hapus Aktivitas
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActivitiesCards({
  table,
  teams,
  units,
  renderSync,
  onMove,
}: ActivitiesCardsProps) {
  const { setDetailActivity, selectionMode } = useActivities()
  const rows = table.getRowModel().rows
  const { data: plans } = usePlans(rows.some((row) => !!row.original.kip_rk_id))
  const planNames = useMemo(
    () => new Map(plans?.map(({ id, nama }) => [id, nama])),
    [plans]
  )
  const reorderHintId = useId()
  const { listRef, drag, handleProps, focusHandle } = useActivityDrag({
    idAt: (index) => rows[index]?.original.id,
    onMove(move) {
      onMove(move)
      if (move.restoreFocus) focusHandle(move.id)
    },
  })

  if (rows.length === 0) {
    return (
      <div className='flex h-24 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground'>
        Tidak ada hasil.
      </div>
    )
  }

  return (
    <ul
      ref={listRef}
      className='flex flex-col divide-y divide-border/50 overflow-hidden rounded-xl border bg-card shadow-sm'
    >
      {rows.map((row, i) => {
        const activity = row.original
        const planName = activity.kip_rk_id && planNames.get(activity.kip_rk_id)
        const isDone = activity.is_done
        const duration =
          !activity.end_date || activity.end_date <= activity.date
            ? calcDuration(activity.start_time, activity.end_time)
            : null
        const unitName = activity.unit
          ? (units.find((u) => u.id === activity.unit)?.name ?? '-')
          : '-'
        const teamName = activity.assignor
          ? (teams.find((t) => t.id === activity.assignor)?.name ?? '-')
          : '-'

        return (
          <li
            key={row.id}
            data-activity-id={activity.id}
            onClick={(event) => {
              const target = event.target as HTMLElement
              if (target.closest('a, button, [role="menu"], [role="checkbox"]'))
                return
              if (selectionMode) {
                row.toggleSelected()
                return
              }
              setDetailActivity(activity)
            }}
            className={cn(
              'group relative flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors hover:bg-muted/30',
              i === 0 && 'rounded-t-xl',
              i === rows.length - 1 && 'rounded-b-xl',
              drag?.id === activity.id && 'bg-muted/60 opacity-60'
            )}
          >
            {drag?.target &&
              (drag.target.beforeId === activity.id ||
                (drag.target.beforeId === null && i === rows.length - 1)) && (
                <span
                  aria-hidden='true'
                  className={cn(
                    'pointer-events-none absolute inset-x-1 h-0.5 rounded-full bg-primary',
                    drag.target.beforeId === null ? 'bottom-0' : 'top-0'
                  )}
                />
              )}
            <div className='flex flex-col items-center gap-1'>
              {selectionMode ? (
                <Checkbox
                  checked={row.getIsSelected()}
                  onCheckedChange={(value) => row.toggleSelected(!!value)}
                  aria-label='Pilih aktivitas'
                  className='mt-0.5'
                />
              ) : (
                <ActivityDoneToggle activity={activity} className='mt-0.5' />
              )}
              {rows.length > 1 && (
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='-mx-2 h-11 w-8 cursor-grab touch-none scroll-mt-20 text-muted-foreground select-none active:cursor-grabbing'
                  aria-label={`Geser aktivitas: ${activity.description}, posisi ${i + 1} dari ${rows.length}`}
                  aria-describedby={reorderHintId}
                  data-reorder-handle
                  {...handleProps(activity.id, i)}
                >
                  <GripVertical aria-hidden='true' />
                </Button>
              )}
              {i === 0 && rows.length > 1 && (
                <span id={reorderHintId} className='sr-only'>
                  Seret atau tekan panah atas dan bawah untuk mengatur urutan
                  manual di halaman ini.
                </span>
              )}
            </div>

            <div className='flex min-w-0 flex-1 flex-col gap-2'>
              {/* Time + Duration + Status */}
              <div className='flex flex-wrap items-center gap-2'>
                <span className='inline-flex max-w-full items-start gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground'>
                  <Calendar className='mt-0.5 h-3 w-3 shrink-0' />
                  <span className='min-w-0 break-words'>
                    {formatActivitySchedule(activity)}
                  </span>
                </span>

                {duration && (
                  <span className='rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground/70 tabular-nums'>
                    {duration}
                  </span>
                )}
                {renderSync(activity)}
              </div>

              {/* Description */}
              <p
                className={cn(
                  'text-[15px] leading-snug font-semibold break-words',
                  isDone && 'text-muted-foreground line-through'
                )}
              >
                {activity.description}
              </p>
              {planName && (
                <p className='text-sm wrap-anywhere text-muted-foreground'>
                  <span className='font-medium'>RK:</span> {planName}
                </p>
              )}
              <SubtaskSummary activityId={activity.id} />

              {activity.notes && (
                <p className='line-clamp-2 text-sm break-words whitespace-pre-line text-muted-foreground'>
                  {activity.notes}
                </p>
              )}

              {/* Metadata */}
              <ActivityProgress
                target={activity.volume}
                realization={activity.realization}
                unitName={unitName}
              />
              <div className='flex flex-wrap items-center gap-x-5 gap-y-1 pt-0.5'>
                {activity.assignor !== null && (
                  <span className='inline-flex items-center gap-1.5 text-xs text-muted-foreground'>
                    <Users className='h-3.5 w-3.5 text-muted-foreground/50' />
                    {teamName}
                  </span>
                )}
                {activity.link_bukti_dukung && (
                  <a
                    href={activity.link_bukti_dukung}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-600 hover:underline'
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link2 className='h-3.5 w-3.5' />
                    Bukti Dukung
                  </a>
                )}
                {activity.coordinates && (
                  <a
                    href={`https://www.google.com/maps/search/${activity.coordinates}`}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-600 hover:underline'
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MapPin className='h-3.5 w-3.5' />
                    Lokasi
                  </a>
                )}
              </div>
            </div>

            {/* Actions */}
            <CardActions
              activity={activity}
              unitName={activity.unit ? unitName : null}
              teamName={activity.assignor ? teamName : null}
            />
          </li>
        )
      })}
    </ul>
  )
}
