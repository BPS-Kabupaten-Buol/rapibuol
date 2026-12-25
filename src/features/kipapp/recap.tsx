import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/auth-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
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
  recapUnassigned,
  type RecapGroup,
} from './lib/recap'
import {
  orderedPeriods,
  periodLabel,
  resolvePeriod,
  type SavedPlan,
} from './lib/rencana'

const notReadyStyle = [
  'border-s-red-500 bg-red-50 dark:bg-red-950/30',
  'bg-red-100 text-red-950 dark:bg-red-900 dark:text-red-100',
] as const

const recapStyle = {
  unfinished: ['Belum selesai', ...notReadyStyle],
  incomplete: ['Belum lengkap', ...notReadyStyle],
  unassigned: ['Tanpa RK', ...notReadyStyle],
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
            Periksa aktivitas sebelum sinkronisasi, termasuk aktivitas tanpa RK.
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
        ) : userId ? (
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
            Masuk untuk melihat rekap aktivitas.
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
  const unassigned = selected
    ? []
    : recapUnassigned(
        all,
        userId,
        plans.find((plan) => periodLabel(plan) === activePeriod)
      )
  const sections = unassigned.length
    ? [...shown, { plan: null, period: '', rows: unassigned }]
    : shown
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
              className='min-h-11 w-full text-start text-base whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:min-w-0'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className='w-(--radix-select-trigger-width)'>
              <SelectItem value='all' className='min-h-11 text-base'>
                Semua periode
              </SelectItem>
              {periods.map((label) => (
                <SelectItem
                  key={label}
                  value={label}
                  className='min-h-11 text-base wrap-anywhere whitespace-normal'
                >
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
          {rows.length + unassigned.length} aktivitas · {shown.length} RK
        </strong>
      </div>
      {rows.length > 0 && (
        <SyncSummary
          key={selected?.plan.id ?? activePeriod}
          activities={rows}
          all={all}
        />
      )}
      {!sections.length && (
        <Card role='status' className='p-6 text-center'>
          Belum ada aktivitas pada pilihan ini. Coba pilih periode lain.
        </Card>
      )}
      {sections.map(({ plan, period, rows }) => (
        <Card
          key={plan?.id ?? 'unassigned'}
          className='gap-0 overflow-hidden py-0 text-sm wrap-anywhere shadow-none'
        >
          <CardHeader className='bg-muted/50 p-4'>
            {period && (
              <p className='text-sm text-muted-foreground'>{period}</p>
            )}
            <h3 className='text-lg font-semibold'>
              {plan ? `RK #${plan.kip_rk_id} · ${plan.nama}` : 'Tanpa RK'}
            </h3>
            {plan ? (
              <p>
                {rows.length} aktivitas · {rows.filter((a) => a.is_done).length}{' '}
                selesai
              </p>
            ) : (
              <p>
                {rows.length} aktivitas belum memiliki RK. Pilih aktivitas untuk
                menetapkan RK sebelum sinkronisasi.
              </p>
            )}
          </CardHeader>
          <CardContent className='px-0'>
            <ul className='divide-y'>
              {rows.map((row) => {
                const status = sync.statuses.get(row.id)
                const state = plan
                  ? recapActivityState(
                      ready ? status : undefined,
                      ready?.has(row.id) ?? false,
                      row.is_done
                    )
                  : 'unassigned'
                const [label, rowStyle, badgeStyle] = recapStyle[state]
                const capaian = plan && row.kip_capaian?.trim()
                return (
                  <li key={row.id} className={cn('border-s-4', rowStyle)}>
                    <Button
                      type='button'
                      variant='ghost'
                      aria-haspopup='dialog'
                      className='grid h-auto min-h-11 w-full cursor-pointer grid-cols-1 justify-stretch gap-2 rounded-none p-4 text-start text-base font-normal whitespace-normal hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:gap-4'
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
                        {capaian && (
                          <span className='block text-muted-foreground'>
                            Capaian SKP: {capaian}
                          </span>
                        )}
                      </span>
                      <span className='flex flex-wrap items-center gap-2 sm:flex-col sm:items-end'>
                        <Badge
                          variant='outline'
                          className={cn(
                            'text-sm whitespace-normal',
                            badgeStyle
                          )}
                        >
                          {plan && sync.isLoading ? 'Memuat status…' : label}
                        </Badge>
                        {plan && (
                          <span>
                            Progres:{' '}
                            {formatAchievement(
                              row.kip_progres ??
                                getActivityAchievement(
                                  row.volume,
                                  row.realization
                                )
                            )}
                          </span>
                        )}
                      </span>
                    </Button>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      ))}
      <KipActivityEdit
        selection={selection}
        close={() => setSelection(undefined)}
      />
    </>
  )
}
