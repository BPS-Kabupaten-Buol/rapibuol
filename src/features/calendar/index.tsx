import { useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { NotificationBell } from '@/components/notification-bell'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { getActivities } from '@/features/activities/api/activities'
import { ActivitiesDialogs } from '@/features/activities/components/activities-dialogs'
import {
  ActivitiesProvider,
  useActivities,
} from '@/features/activities/components/activities-provider'
import { ActivityDoneToggle } from '@/features/activities/components/activity-done-toggle'
import { ActivityProgress } from '@/features/activities/components/activity-progress'
import { useMoveActivity } from '@/features/activities/hooks/use-move-activity'
import { formatActivityTime } from '@/features/activities/lib/activity-time'
import { MonthGrid } from './components/month-grid'
import { TimeGrid } from './components/time-grid'
import { groupActivitiesByDay } from './lib/group-activities-by-day'

type CalendarView = 'day' | 'week' | 'month'

const VIEWS: Array<{ value: CalendarView; label: string }> = [
  { value: 'day', label: 'Hari' },
  { value: 'week', label: 'Minggu' },
  { value: 'month', label: 'Bulan' },
]

const WEEK_OPTIONS = { weekStartsOn: 1 as const }

function CalendarContent() {
  const { user } = useAuth()
  const { setOpen, setDefaultDate, setDefaultQuadrant, setDetailActivity } =
    useActivities()
  const [view, setView] = useState<CalendarView>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const moveActivity = useMoveActivity()

  const {
    data: activities = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['activities', user?.id],
    queryFn: () => getActivities(user?.id),
    enabled: !!user?.id,
  })

  const activitiesByDay = useMemo(
    () => groupActivitiesByDay(activities),
    [activities]
  )

  const weekStart = startOfWeek(anchor, WEEK_OPTIONS)
  const weekEnd = endOfWeek(anchor, WEEK_OPTIONS)

  const periodLabel =
    view === 'day'
      ? anchor.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : view === 'week'
        ? `${weekStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${weekEnd.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : anchor.toLocaleDateString('id-ID', {
            month: 'long',
            year: 'numeric',
          })

  const selectedKey = selectedDay ? format(selectedDay, 'yyyy-MM-dd') : null
  const selectedActivities = selectedKey
    ? (activitiesByDay.get(selectedKey) ?? [])
    : []

  const shiftPeriod = (direction: 1 | -1) => {
    const step =
      view === 'day' ? addDays : view === 'week' ? addWeeks : addMonths
    setAnchor((current) => step(current, direction))
  }

  const openCreate = (date: Date | null) => {
    setDefaultDate(date)
    setDefaultQuadrant(null)
    setOpen('create')
    setSelectedDay(null)
  }

  const handleCreateForDay = () => openCreate(selectedDay)

  return (
    <>
      <Header fixed className='shrink-0'>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <NotificationBell />
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main
        fixed
        fluid
        className='min-h-0 min-w-0 flex-1 gap-2 overflow-hidden px-2 py-2 sm:gap-4 sm:px-4 sm:py-4'
      >
        <div className='flex shrink-0 flex-wrap items-center justify-between gap-2'>
          <h2 className='text-2xl font-bold tracking-tight max-sm:sr-only'>
            Kalender
          </h2>

          <div className='sm:hidden'>
            <Select
              value={view}
              onValueChange={(value) => setView(value as CalendarView)}
            >
              <SelectTrigger
                aria-label='Tampilan kalender'
                className='min-h-11 w-28'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIEWS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <div className='hidden items-center rounded-md border p-0.5 sm:flex'>
              {VIEWS.map((item) => (
                <Button
                  key={item.value}
                  size='sm'
                  variant={view === item.value ? 'secondary' : 'ghost'}
                  className='min-h-11 px-2.5'
                  aria-pressed={view === item.value}
                  onClick={() => setView(item.value)}
                >
                  {item.label}
                </Button>
              ))}
            </div>

            <Button
              variant='outline'
              size='icon'
              className='size-11'
              aria-label='Sebelumnya'
              onClick={() => shiftPeriod(-1)}
            >
              <ChevronLeft className='h-4 w-4' />
            </Button>
            <Button
              variant='outline'
              className='min-h-11 px-2 text-xs sm:px-3 sm:text-sm'
              onClick={() => setAnchor(new Date())}
            >
              Hari Ini
            </Button>
            <Button
              variant='outline'
              size='icon'
              className='size-11'
              aria-label='Berikutnya'
              onClick={() => shiftPeriod(1)}
            >
              <ChevronRight className='h-4 w-4' />
            </Button>
          </div>
        </div>

        {isError && (
          <div
            role='alert'
            className='flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm'
          >
            Aktivitas kalender gagal dimuat.
            <Button variant='outline' onClick={() => void refetch()}>
              Coba lagi
            </Button>
          </div>
        )}
        <Card className='min-h-0 min-w-0 flex-1 gap-0 overflow-hidden py-0'>
          <div className='flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2 sm:px-4'>
            <h3
              title={periodLabel}
              className='min-w-0 text-sm font-semibold capitalize sm:text-base'
            >
              {periodLabel}
            </h3>
            <Button
              size='sm'
              className='min-h-11 min-w-11 gap-1'
              aria-label='Tambah aktivitas'
              onClick={() => openCreate(view === 'day' ? anchor : null)}
            >
              <Plus className='h-4 w-4' />
              <span className='max-sm:hidden'>Aktivitas</span>
            </Button>
          </div>

          {view !== 'month' ? (
            <TimeGrid
              key={`${view}-${format(anchor, 'yyyy-MM-dd')}`}
              days={
                view === 'day'
                  ? [anchor]
                  : Array.from({ length: 7 }, (_, index) =>
                      addDays(weekStart, index)
                    )
              }
              activities={activities}
              loading={isLoading || isError}
              onSelectDay={setSelectedDay}
              onSelectActivity={setDetailActivity}
              onMoveActivity={(activity, deltaDays) =>
                moveActivity.mutate({ activity, deltaDays })
              }
            />
          ) : (
            <MonthGrid
              key={format(anchor, 'yyyy-MM')}
              month={startOfMonth(anchor)}
              activities={activities}
              activitiesByDay={activitiesByDay}
              onSelectDay={setSelectedDay}
              onSelectActivity={setDetailActivity}
              onMoveActivity={(activity, deltaDays) =>
                moveActivity.mutate({ activity, deltaDays })
              }
            />
          )}
        </Card>

        {isLoading && (
          <p className='text-sm text-muted-foreground'>Memuat aktivitas...</p>
        )}

        <Dialog
          open={!!selectedDay}
          onOpenChange={(open) => {
            if (!open) setSelectedDay(null)
          }}
        >
          <DialogContent className='flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-lg'>
            <DialogHeader>
              <DialogTitle>
                {selectedDay
                  ? selectedDay.toLocaleDateString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : ''}
              </DialogTitle>
              <DialogDescription>
                {selectedActivities.length} aktivitas pada hari ini.
              </DialogDescription>
            </DialogHeader>

            <ScrollArea className='h-[55dvh] min-h-0 min-w-0'>
              <ul className='w-full divide-y'>
                {selectedActivities.map((activity) => (
                  <li
                    key={activity.id}
                    className='flex items-start gap-2 p-3 transition-colors hover:bg-muted/50'
                  >
                    <ActivityDoneToggle
                      activity={activity}
                      className='mt-0.5'
                    />
                    <button
                      type='button'
                      className='min-w-0 flex-1 text-left'
                      onClick={() => {
                        setDetailActivity(activity)
                      }}
                    >
                      <p
                        className={cn(
                          'text-sm font-medium break-words',
                          activity.is_done &&
                            'text-muted-foreground line-through'
                        )}
                      >
                        {activity.description}
                      </p>
                      {(activity.start_time || activity.end_date) && (
                        <p className='mt-0.5 text-xs text-muted-foreground tabular-nums'>
                          {formatActivityTime(
                            activity.start_time,
                            activity.end_time
                          )}
                          {activity.end_date && (
                            <span>
                              {' '}
                              &middot; s/d{' '}
                              {new Date(activity.end_date).toLocaleDateString(
                                'id-ID',
                                {
                                  day: 'numeric',
                                  month: 'short',
                                }
                              )}
                            </span>
                          )}
                        </p>
                      )}
                      <ActivityProgress
                        target={activity.volume}
                        realization={activity.realization}
                        className='mt-2'
                      />
                    </button>
                  </li>
                ))}

                {selectedActivities.length === 0 && (
                  <li className='p-6 text-center text-sm text-muted-foreground'>
                    Tidak ada aktivitas pada hari ini.
                  </li>
                )}
              </ul>
            </ScrollArea>

            <div className='mt-3 flex justify-end'>
              <Button className='gap-1' onClick={handleCreateForDay}>
                <Plus className='h-4 w-4' />
                Tambah Aktivitas
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </Main>

      <ActivitiesDialogs />
    </>
  )
}

export function CalendarPage() {
  return (
    <ActivitiesProvider>
      <CalendarContent />
    </ActivitiesProvider>
  )
}
