import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/auth-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import type { Activity } from '@/features/activities/data/schema'
import {
  formatAchievement,
  getActivityAchievement,
} from '@/features/activities/lib/activity-achievement'
import { formatReportDate } from '@/features/reports/lib/report-period'
import { usePlans } from './api/rencana'
import { useKipSync } from './api/sync'
import {
  KipActivityEdit,
  type KipEditSelection,
} from './components/kip-activity-edit'
import { PlanPicker } from './components/plan-picker'
import { SyncSummary } from './components/sync-summary'
import {
  recapActivityState,
  recapGroups,
  recapReadiness,
  type RecapGroup,
} from './lib/recap'
import { orderedPeriods, resolvePeriod, type SavedPlan } from './lib/rencana'

const notReadyStyle = [
  'border-s-red-500 bg-red-50 dark:bg-red-950/30',
  'bg-red-100 text-red-950 dark:bg-red-900 dark:text-red-100',
] as const

const recapStyle = {
  unfinished: ['Belum selesai', ...notReadyStyle],
  incomplete: ['Belum lengkap', ...notReadyStyle],
  ready: [
    'Lengkap · Siap disimpan',
    'border-s-blue-500 bg-blue-50 dark:bg-blue-950/30',
    'bg-blue-100 text-blue-950 dark:bg-blue-900 dark:text-blue-100',
  ],
  synced: [
    'Sudah tersinkron',
    'border-s-emerald-500 bg-emerald-50 dark:bg-emerald-950/30',
    'bg-emerald-100 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-100',
  ],
  review: [
    'Perlu diperiksa',
    'border-s-amber-500 bg-amber-50 dark:bg-amber-950/25',
    'bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
  ],
  unknown: [
    'Status tidak tersedia',
    'border-s-transparent',
    'bg-muted text-foreground',
  ],
} as const

export function KipRecap() {
  const userId = useAuth().user?.id
  const activities = useQuery({
    queryKey: ['activities', userId],
    queryFn: () => getActivities(userId),
    enabled: !!userId,
  })
  const plans = usePlans(true)
  const groups = useMemo(
    () =>
      userId && activities.data && plans.data
        ? recapGroups(activities.data, plans.data, userId)
        : [],
    [activities.data, plans.data, userId]
  )

  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <NotificationBell />
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>
      <Main className='flex min-w-0 flex-1 flex-col gap-5'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Rekap KiPApp</h2>
          <p className='mt-1 text-sm text-muted-foreground'>
            Aktivitas utama yang sudah memiliki RK, termasuk yang belum lengkap.
          </p>
        </div>
        {activities.isError || plans.isError ? (
          <div role='alert' className='space-y-2'>
            <p>Aktivitas atau RK gagal dimuat.</p>
            <Button
              variant='outline'
              onClick={() => {
                if (activities.isError) void activities.refetch()
                if (plans.isError) void plans.refetch()
              }}
            >
              Coba lagi
            </Button>
          </div>
        ) : !activities.data || !plans.data ? (
          <p role='status'>Memuat rekap…</p>
        ) : plans.data.length && userId ? (
          <RecapList
            key={userId}
            userId={userId}
            groups={groups}
            all={activities.data}
            plans={plans.data}
          />
        ) : (
          <p
            role='status'
            className='rounded-xl border p-6 text-center text-sm'
          >
            Belum ada aktivitas dengan RK. Tetapkan RK di menu Aktivitas.
          </p>
        )}
      </Main>
    </>
  )
}

function RecapList({
  groups,
  all,
  plans,
  userId,
}: {
  groups: RecapGroup[]
  all: Activity[]
  plans: SavedPlan[]
  userId: string
}) {
  const [period, setPeriod] = useState<string>()
  const [rk, setRk] = useState('')
  const [selection, setSelection] = useState<KipEditSelection>()
  const periods = orderedPeriods(plans)
  const activePeriod = resolvePeriod(periods, period)
  const options =
    activePeriod === 'all'
      ? groups
      : groups.filter((group) => group.period === activePeriod)
  const selected = options.find(({ plan }) => plan.id === rk)
  const shown = selected ? [selected] : options
  const rows = shown.flatMap((group) => group.rows)
  const sync = useKipSync(rows)
  const ready =
    sync.isLoading || sync.isError
      ? undefined
      : recapReadiness(rows, plans, userId, sync.statuses)

  return (
    <>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='min-w-0 space-y-2'>
          <label htmlFor='recap-period' className='text-sm font-medium'>
            Periode SKP
          </label>
          <Select
            value={activePeriod}
            onValueChange={(value) => {
              setPeriod(value)
              setRk('')
            }}
          >
            <SelectTrigger
              id='recap-period'
              className='min-h-11 w-full *:data-[slot=select-value]:truncate'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className='w-(--radix-select-trigger-width)'>
              <SelectItem value='all'>Semua periode</SelectItem>
              {periods.map((label) => (
                <SelectItem key={label} value={label} className='wrap-anywhere'>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='min-w-0 space-y-2'>
          <label htmlFor='recap-rk' className='text-sm font-medium'>
            Rencana Kinerja (RK)
          </label>
          <PlanPicker
            id='recap-rk'
            plans={options.map((group) => group.plan)}
            value={selected?.plan.id ?? ''}
            onChange={setRk}
            optional
            emptyLabel='Semua RK'
          />
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <strong role='status' className='text-sm'>
          {rows.length} aktivitas · {shown.length} RK
        </strong>
      </div>
      {rows.length ? (
        <SyncSummary
          key={selected?.plan.id ?? activePeriod}
          activities={rows}
          all={all}
        />
      ) : (
        <p role='status' className='rounded-xl border p-6 text-center'>
          Belum ada aktivitas dengan RK pada pilihan ini. Pilih periode lain
          atau tetapkan RK di halaman Aktivitas.
        </p>
      )}
      {shown.map(({ plan, period, rows }) => (
        <section
          key={plan.id}
          className='rounded-xl border bg-card text-sm wrap-anywhere'
        >
          <div className='space-y-1 rounded-t-xl bg-muted/50 p-4'>
            <p className='text-xs text-muted-foreground'>{period}</p>
            <h3 className='font-semibold'>
              RK #{plan.kip_rk_id} · {plan.nama}
            </h3>
            <p>
              {rows.length} aktivitas · {rows.filter((a) => a.is_done).length}{' '}
              selesai
            </p>
          </div>
          <ul className='divide-y'>
            {rows.map((row) => {
              const status = sync.statuses.get(row.id)
              const state = recapActivityState(
                ready ? status : undefined,
                ready?.has(row.id) ?? false,
                row.is_done
              )
              const [label, rowStyle, badgeStyle] = recapStyle[state]
              const progress =
                row.kip_progres ??
                getActivityAchievement(row.volume, row.realization)
              return (
                <li key={row.id} className={cn('border-s-4', rowStyle)}>
                  <button
                    type='button'
                    aria-haspopup='dialog'
                    className='grid min-h-11 w-full cursor-pointer gap-2 p-4 text-start hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:gap-4'
                    onClick={(event) =>
                      setSelection({
                        activity: row,
                        trigger: event.currentTarget,
                      })
                    }
                  >
                    <span className='text-muted-foreground'>
                      {formatReportDate(row.date, row.end_date)}
                    </span>
                    <span className='space-y-1'>
                      <span className='flex items-start gap-2 font-semibold'>
                        {row.description}
                        <Pencil
                          aria-hidden
                          className='mt-0.5 size-4 shrink-0 text-muted-foreground'
                        />
                      </span>
                      <span className='block text-muted-foreground'>
                        Capaian SKP: {row.kip_capaian?.trim() || 'Belum diisi'}
                      </span>
                    </span>
                    <span className='flex flex-wrap items-center gap-2 sm:flex-col sm:items-end'>
                      <Badge
                        variant='outline'
                        className={cn('whitespace-normal', badgeStyle)}
                      >
                        {sync.isLoading ? 'Memuat status…' : label}
                      </Badge>
                      <span>Progres: {formatAchievement(progress)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <KipActivityEdit
        selection={selection}
        close={() => setSelection(undefined)}
      />
    </>
  )
}
