import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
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
import { ExportKip } from './components/export-kip'
import { PlanPicker } from './components/plan-picker'
import { SyncSummary } from './components/sync-summary'
import { recapGroups, type RecapGroup } from './lib/recap'
import { syncLabels } from './lib/sync'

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
        ) : groups.length ? (
          <RecapList key={userId} groups={groups} all={activities.data} />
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

function RecapList({ groups, all }: { groups: RecapGroup[]; all: Activity[] }) {
  const [period, setPeriod] = useState('all')
  const [rk, setRk] = useState('')
  const [showExport, setShowExport] = useState(false)
  const periods = new Set(groups.map((group) => group.period))
  const activePeriod = periods.has(period) ? period : 'all'
  const options =
    activePeriod === 'all'
      ? groups
      : groups.filter((group) => group.period === activePeriod)
  const selected = options.find(({ plan }) => plan.id === rk)
  const shown = selected ? [selected] : options
  const rows = shown.flatMap((group) => group.rows)
  const sync = useKipSync(rows)
  const mixed = !selected && activePeriod === 'all' && periods.size > 1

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
              {[...periods].map((label) => (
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
        <Button onClick={() => setShowExport(true)} disabled={mixed}>
          <Download /> Ekspor KiPApp
        </Button>
      </div>
      {mixed ? (
        <p className='text-sm text-muted-foreground'>
          Pilih satu periode SKP atau satu RK untuk ekspor dan sinkronisasi.
        </p>
      ) : (
        <>
          <SyncSummary
            key={selected?.plan.id ?? activePeriod}
            activities={rows}
            all={all}
            openExport={() => setShowExport(true)}
          />
          {showExport && (
            <ExportKip
              activities={rows}
              reportLabel={shown[0].period}
              close={() => setShowExport(false)}
            />
          )}
        </>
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
              const progress =
                row.kip_progres ??
                getActivityAchievement(row.volume, row.realization)
              return (
                <li
                  key={row.id}
                  className='grid gap-2 p-4 sm:grid-cols-[9rem_1fr_auto] sm:gap-4'
                >
                  <span className='text-muted-foreground'>
                    {formatReportDate(row.date, row.end_date)}
                  </span>
                  <div className='space-y-1'>
                    <p className='font-medium'>{row.description}</p>
                    <p className='text-muted-foreground'>
                      Capaian SKP: {row.kip_capaian?.trim() || 'Belum diisi'}
                    </p>
                  </div>
                  <div className='flex flex-wrap items-center gap-2 sm:flex-col sm:items-end'>
                    <span>Progres: {formatAchievement(progress)}</span>
                    <Badge
                      variant={status === 'synced' ? 'default' : 'secondary'}
                    >
                      {sync.isLoading
                        ? 'Memuat status…'
                        : sync.isError || !status
                          ? 'Status tidak tersedia'
                          : syncLabels[status]}
                    </Badge>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
