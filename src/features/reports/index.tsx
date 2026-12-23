import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { id as localeId } from 'date-fns/locale'
import { Download } from 'lucide-react'
import { downloadBlob } from '@/lib/docx'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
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
import {
  formatAchievement,
  getActivityAchievement,
} from '@/features/activities/lib/activity-achievement'
import { ExportKip } from '@/features/kipapp/components/export-kip'
import { SyncSummary } from '@/features/kipapp/components/sync-summary'
import { getTeams } from '@/features/teams/api/teams'
import { getUnits } from '@/features/units/api/units'
import { ReportPreview } from './components/report-preview'
import {
  buildReportDocx,
  reportFileName,
  type ReportDocInput,
} from './lib/build-report-docx'
import { buildReportPdf } from './lib/build-report-pdf'
import { buildReportXlsx } from './lib/build-report-xlsx'
import {
  buildReport,
  formatReportDate,
  getReportKindLabel,
  getReportLabel,
  getReportRange,
  type ReportKind,
  type ReportPeriod,
} from './lib/report-period'

const MONTH_LABELS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const QUARTER_LABELS = [
  'Triwulan I',
  'Triwulan II',
  'Triwulan III',
  'Triwulan IV',
]

type ReportProfileRow = { name: string | null; email: string | null }

export function ReportsPage() {
  const { user } = useAuth()
  const userId = user?.id
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1
  const [kind, setKind] = useState<ReportKind>('quarterly')
  const [month, setMonth] = useState(currentMonth)
  const [quarter, setQuarter] = useState(Math.floor((currentMonth - 1) / 3) + 1)
  const [year, setYear] = useState(currentYear)
  const [showKip, setShowKip] = useState(false)

  const {
    data: activities = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['activities', userId],
    queryFn: () => getActivities(userId),
    enabled: !!userId,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['units'],
    queryFn: getUnits,
  })
  const { data: teams = [] } = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: getTeams,
  })
  const { data: profile } = useQuery({
    queryKey: ['profile-basic', userId],
    queryFn: async (): Promise<ReportProfileRow | null> => {
      if (!userId) return null
      const { data } = await supabase
        .from('profiles')
        .select('name, email')
        .eq('id', userId)
        .single()
      return (data as ReportProfileRow) ?? null
    },
    enabled: !!userId,
  })
  const period = useMemo<ReportPeriod>(
    () =>
      kind === 'monthly' ? { kind, year, month } : { kind, year, quarter },
    [kind, year, month, quarter]
  )
  const range = useMemo(() => getReportRange(period), [period])
  const report = useMemo(
    () =>
      buildReport(activities, range, (unitId) =>
        unitId ? (units.find((unit) => unit.id === unitId)?.name ?? '') : ''
      ),
    [activities, range, units]
  )
  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear])
    for (const activity of activities) {
      const startYear = Number(activity.date.slice(0, 4))
      if (startYear > 1900) years.add(startYear)
      if (activity.end_date) {
        const endYear = Number(activity.end_date.slice(0, 4))
        if (endYear > 1900) years.add(endYear)
      }
    }
    return Array.from(years).sort((a, b) => b - a)
  }, [activities, currentYear])

  const input: ReportDocInput = {
    employeeName: profile?.name ?? '-',
    periodLabel: getReportLabel(period),
    kindLabel: getReportKindLabel(period),
    printedOn: format(new Date(), 'd MMMM yyyy', { locale: localeId }),
    rows: report.rows.map((activity) => ({
      date: formatReportDate(activity.date, activity.end_date),
      time: activity.start_time
        ? `${activity.start_time.slice(0, 5)}${activity.end_time ? `-${activity.end_time.slice(0, 5)}` : ''}`
        : '-',
      description: activity.description,
      target: activity.volume === null ? '-' : String(activity.volume),
      realization: String(activity.realization ?? 0),
      achievement: formatAchievement(
        getActivityAchievement(activity.volume, activity.realization)
      ),
      unit: units.find((unit) => unit.id === activity.unit)?.name ?? '-',
      team: teams.find((team) => team.id === activity.assignor)?.name ?? '-',
      link: activity.link_bukti_dukung ?? '',
      status: activity.is_done ? 'Selesai' : 'Belum',
    })),
    summary: report.summary,
  }
  const handleDownload = (target: 'docx' | 'pdf' | 'xlsx') => {
    const blob =
      target === 'docx'
        ? buildReportDocx(input)
        : target === 'pdf'
          ? buildReportPdf(input)
          : buildReportXlsx(input)
    downloadBlob(blob, reportFileName(input, target))
  }

  return (
    <>
      <Header fixed data-print='hide'>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <NotificationBell />
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>
      <Main
        fluid
        data-print='page'
        className='flex min-w-0 flex-1 flex-col gap-6'
      >
        <div className='no-print flex flex-wrap items-end justify-between gap-4'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Laporan</h2>
            <p className='text-muted-foreground'>
              Rekap kegiatan bulanan atau triwulanan, siap dicetak.
            </p>
          </div>
          <div className='grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto'>
            {(['docx', 'xlsx', 'pdf'] as const).map((target) => (
              <Button
                key={target}
                variant={target === 'pdf' ? 'default' : 'outline'}
                className='min-h-11 gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid'
                disabled={isLoading || isError}
                onClick={() => handleDownload(target)}
              >
                <Download className='size-4' />
                {target === 'xlsx' ? 'Excel' : target.toUpperCase()}
              </Button>
            ))}
            <Button
              variant='outline'
              className='col-span-3 min-h-11 gap-2'
              disabled={isLoading || isError || !report.rows.length}
              onClick={() => setShowKip(true)}
            >
              <Download className='size-4' />
              KiPApp
            </Button>
          </div>
        </div>
        {showKip && (
          <ExportKip
            activities={report.rows}
            reportLabel={input.periodLabel}
            close={() => setShowKip(false)}
          />
        )}
        <div className='no-print grid grid-cols-2 gap-4 sm:max-w-xl sm:grid-cols-3'>
          <div className='col-span-2 space-y-2 sm:col-span-1'>
            <label htmlFor='report-kind' className='text-sm font-medium'>
              Jenis laporan
            </label>
            <Select
              value={kind}
              onValueChange={(value) => setKind(value as ReportKind)}
            >
              <SelectTrigger
                id='report-kind'
                className='min-h-11 w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='monthly'>Bulanan</SelectItem>
                <SelectItem value='quarterly'>Triwulanan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-2'>
            <label htmlFor='report-period' className='text-sm font-medium'>
              Periode
            </label>
            <Select
              value={String(kind === 'monthly' ? month : quarter)}
              onValueChange={(value) =>
                kind === 'monthly'
                  ? setMonth(Number(value))
                  : setQuarter(Number(value))
              }
            >
              <SelectTrigger
                id='report-period'
                className='min-h-11 w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(kind === 'monthly' ? MONTH_LABELS : QUARTER_LABELS).map(
                  (label, index) => (
                    <SelectItem key={label} value={String(index + 1)}>
                      {label}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-2'>
            <label htmlFor='report-year' className='text-sm font-medium'>
              Tahun
            </label>
            <Select
              value={String(year)}
              onValueChange={(value) => setYear(Number(value))}
            >
              <SelectTrigger
                id='report-year'
                className='min-h-11 w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {!isLoading && !isError && report.rows.length > 0 && (
          <SyncSummary
            key={input.periodLabel}
            activities={report.rows}
            all={activities}
            openExport={() => setShowKip(true)}
          />
        )}
        <ReportPreview
          input={input}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
        />
      </Main>
    </>
  )
}
