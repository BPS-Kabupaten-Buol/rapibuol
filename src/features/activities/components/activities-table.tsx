import { useEffect, useMemo, useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import {
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import {
  ArrowUpDown,
  Check,
  Download,
  History,
  LayoutGrid,
  ListChecks,
  Table as TableIcon,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/auth-provider'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTablePagination, DataTableToolbar } from '@/components/data-table'
import { usePlans } from '@/features/kipapp/api/rencana'
import { useKipSync } from '@/features/kipapp/api/sync'
import { KipHistory } from '@/features/kipapp/components/kip-history'
import { syncLabels, type SyncStatus } from '@/features/kipapp/lib/sync'
import { getTeams } from '@/features/teams/api/teams'
import { getUnits } from '@/features/units/api/units'
import { type Activity } from '../data/schema'
import {
  getMonthRange,
  getPresetRange,
  isActivityWithinRange,
  type DatePeriod,
  type DatePreset,
} from '../lib/activity-date-range'
import {
  compareCards,
  moveActivityCard,
  readCardOrder,
  type CardOrder,
} from '../lib/card-order'
import { exportActivities } from '../lib/export-activities'
import { ActivitiesCards } from './activities-cards'
import { activitiesColumns } from './activities-columns'
import { useActivities } from './activities-provider'
import {
  matchesActivityFilters,
  type RkFilter,
  type SyncFilter,
} from './activity-filters'
import { DataTableBulkActions } from './data-table-bulk-actions'

const route = getRouteApi('/_authenticated/activities/')

type DataTableProps = {
  data: Activity[]
  isLoading?: boolean
}

type DateFilter = DatePreset

const DATE_FILTER_LABELS: Record<DateFilter, string> = {
  today: 'Hari Ini',
  week: 'Minggu Ini',
  month: 'Bulan Ini',
}

const syncDots: Record<SyncStatus, string> = {
  pending: 'bg-muted-foreground/60',
  synced: 'bg-emerald-500',
  failed: 'bg-destructive',
  changed: 'bg-amber-500',
  uncertain: 'bg-orange-500',
}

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

export function ActivitiesTable(props: DataTableProps) {
  const { user } = useAuth()
  const orderKey = user?.id ? `activity-card-order:${user.id}` : null
  return <ActivityList key={orderKey} orderKey={orderKey} {...props} />
}

function ActivityList({
  data,
  isLoading,
  orderKey,
}: DataTableProps & { orderKey: string | null }) {
  const { setDetailActivity, selectionMode, setSelectionMode } = useActivities()

  const { data: teams = [] } = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: getTeams,
  })

  const { data: units = [] } = useQuery({
    queryKey: ['units'],
    queryFn: getUnits,
  })

  const sync = useKipSync(data)
  const [rkFilter, setRkFilter] = useState<RkFilter>('all')
  const [syncFilter, setSyncFilter] = useState<SyncFilter>('all')
  const [history, setHistory] = useState<Activity[]>()
  const syncMessage = sync.isError
    ? 'Status tidak tersedia'
    : sync.isLoading
      ? 'Memuat status…'
      : null

  function renderSync(activity: Activity) {
    const status = sync.statuses.get(activity.id)
    return (
      <Button
        variant='outline'
        size='sm'
        className='h-auto min-h-6 max-w-full gap-1.5 px-2 py-0.5 text-xs whitespace-normal'
        title='Lihat riwayat sinkronisasi KiPApp'
        aria-haspopup='dialog'
        onClick={() => setHistory([activity])}
      >
        {status && !syncMessage && (
          <span
            className={cn('size-2 shrink-0 rounded-full', syncDots[status])}
          />
        )}
        KiPApp:{' '}
        {syncMessage ?? (status ? syncLabels[status] : 'Tidak diketahui')}
      </Button>
    )
  }

  // Date preset filter state - default: today
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')

  // Filter bulan/tahun; mengalahkan preset selama dipilih.
  const [period, setPeriod] = useState<DatePeriod | null>(null)
  const [periodYear, setPeriodYear] = useState(() => new Date().getFullYear())

  const [viewMode, setViewMode] = useState<'table' | 'card'>('card')
  const [cardOrder, setCardOrder] = useState(() => readCardOrder(orderKey))

  function saveCardOrder(order: CardOrder) {
    setCardOrder(order)
    try {
      if (orderKey) localStorage.setItem(orderKey, JSON.stringify(order))
    } catch {
      toast.error(
        'Urutan hanya tersimpan sementara karena penyimpanan browser tidak tersedia.'
      )
    }
  }

  const handleFilterChange = useCallback((filter: DateFilter) => {
    setDateFilter(filter)
    setPeriod(null)
  }, [])

  const handleMonthChange = useCallback(
    (value: string) => {
      const month = Number(value)
      if (!Number.isFinite(month) || month < 1 || month > 12) return

      setPeriod({ year: periodYear, month })
    },
    [periodYear]
  )

  const handleYearChange = useCallback((value: string) => {
    const year = Number(value)
    if (!Number.isFinite(year)) return

    setPeriodYear(year)
    setPeriod((current) => (current ? { ...current, year } : current))
  }, [])

  const availableYears = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear()])

    for (const activity of data) {
      const startYear = Number(activity.date.slice(0, 4))
      if (startYear > 1900) years.add(startYear)

      if (activity.end_date) {
        const endYear = Number(activity.end_date.slice(0, 4))
        if (endYear > 1900) years.add(endYear)
      }
    }

    return Array.from(years).sort((a, b) => b - a)
  }, [data])

  // Aktivitas ikut tampil kalau rentangnya beririsan dengan filter, jadi
  // kegiatan yang berakhir hari ini tetap muncul di "Hari Ini".
  const filteredData = useMemo(() => {
    const range = period ? getMonthRange(period) : getPresetRange(dateFilter)

    const filtered = data.filter(
      (activity) =>
        isActivityWithinRange(activity, range) &&
        matchesActivityFilters(
          activity.kip_rk_id,
          syncMessage ? undefined : sync.statuses.get(activity.id),
          rkFilter,
          syncFilter
        )
    )
    if (viewMode === 'card') filtered.sort(compareCards(cardOrder))
    return filtered
  }, [
    data,
    dateFilter,
    period,
    rkFilter,
    syncFilter,
    syncMessage,
    sync.statuses,
    viewMode,
    cardOrder,
  ])

  const plans = usePlans(filteredData.some((activity) => !!activity.kip_rk_id))
  const planNames = useMemo(
    () => new Map(plans.data?.map(({ id, nama }) => [id, nama])),
    [plans.data]
  )

  function renderPlan({ kip_rk_id: id }: Activity) {
    if (!id) {
      return (
        <span className='self-start rounded-md border border-dashed px-2 py-1 text-xs font-medium text-muted-foreground'>
          Belum ada RK
        </span>
      )
    }
    return (
      <p className='rounded-md border-s-4 border-primary bg-primary/10 px-2 py-1.5 text-sm wrap-anywhere whitespace-normal'>
        <span className='font-semibold'>Rencana Kinerja:</span>{' '}
        {planNames.get(id)?.trim() ||
          (plans.isLoading ? 'Memuat nama RK…' : 'Nama RK tidak tersedia')}
      </p>
    )
  }

  // Local UI-only states
  const [rowSelection, setRowSelection] = useState({})
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})

  // Local state management for table (uncomment to use local-only state, not synced with URL)
  // const [globalFilter, onGlobalFilterChange] = useState('')
  // const [columnFilters, onColumnFiltersChange] = useState<ColumnFiltersState>([])
  // const [pagination, onPaginationChange] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // Synced with URL states (updated to match route search schema defaults)
  const {
    globalFilter,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  } = useTableUrlState({
    search: route.useSearch(),
    navigate: route.useNavigate(),
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: true, key: 'filter', trim: false },
    columnFilters: [
      { columnId: 'is_done', searchKey: 'is_done', type: 'array' },
      { columnId: 'assignor', searchKey: 'assignor', type: 'array' },
    ],
  })

  const searchValue =
    globalFilter?.trim().replace(/\s+/g, ' ').toLowerCase() ?? ''

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filteredData,
    getRowId: (activity) => String(activity.id),
    // Autosave tidak boleh mereset halaman dan memicu navigasi drawer.
    autoResetPageIndex: false,
    manualSorting: viewMode === 'card',
    columns: activitiesColumns(
      teams,
      units,
      selectionMode,
      renderSync,
      renderPlan
    ),
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      globalFilter,
      pagination,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getColumnCanGlobalFilter: (column) => column.id === 'description',
    globalFilterFn: (row) =>
      row.original.description
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .includes(searchValue),
    filterFns: {
      dateRange: (row, columnId, filterValue) => {
        const rowDate = new Date(row.getValue(columnId))
        const [startDate, endDate] = filterValue as [string, string]

        if (!startDate && !endDate) return true
        if (startDate && !endDate) return rowDate >= new Date(startDate)
        if (!startDate && endDate) return rowDate <= new Date(endDate)
        return rowDate >= new Date(startDate) && rowDate <= new Date(endDate)
      },
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    onPaginationChange,
    onGlobalFilterChange,
    onColumnFiltersChange,
  })

  const pageCount = table.getPageCount()
  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const filteredRows = table.getFilteredRowModel().rows
  const selectedCount = table.getFilteredSelectedRowModel().rows.length

  const stopSelectionMode = () => {
    table.resetRowSelection()
    setSelectionMode(false)
  }

  const toggleSelectionMode = () => {
    if (selectionMode) {
      stopSelectionMode()
      return
    }
    setSelectionMode(true)
  }

  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16', // Add margin bottom to the table on mobile when the toolbar is visible
        'flex flex-1 flex-col gap-4'
      )}
    >
      <DataTableToolbar
        table={table}
        searchPlaceholder='Cari deskripsi...'
        filters={
          [
            // {
            //   columnId: 'assignor',
            //   title: 'Tim',
            //   options: teams.map((t) => ({ label: t.name, value: String(t.id) })),
            // },
          ]
        }
        viewSlot={
          <div className='flex min-w-0 items-center gap-2'>
            <Button
              variant={selectionMode ? 'secondary' : 'outline'}
              size='sm'
              className='h-8 gap-1.5'
              onClick={toggleSelectionMode}
              aria-label={
                selectionMode ? 'Batal pilih aktivitas' : 'Pilih aktivitas'
              }
            >
              {selectionMode ? (
                <X className='h-3.5 w-3.5' />
              ) : (
                <ListChecks className='h-3.5 w-3.5' />
              )}
              <span className='max-sm:hidden'>
                {selectionMode ? 'Batal' : 'Pilih'}
              </span>
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5'
              onClick={() =>
                exportActivities(
                  filteredRows.map((row) => row.original),
                  teams,
                  units
                )
              }
              disabled={filteredRows.length === 0}
            >
              <Download className='h-3.5 w-3.5' />
              <span className='max-sm:hidden'>Export</span>
            </Button>
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as 'table' | 'card')}
              className='h-8'
            >
              <TabsList className='h-8 p-1'>
                <TabsTrigger
                  value='card'
                  className='h-6 px-2'
                  title='Tampilan Kartu'
                >
                  <LayoutGrid className='h-3.5 w-3.5' />
                </TabsTrigger>
                <TabsTrigger
                  value='table'
                  className='h-6 px-2'
                  title='Tampilan Tabel'
                >
                  <TableIcon className='h-3.5 w-3.5' />
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        }
        dateRangeSlot={
          <div className='flex min-w-0 flex-wrap items-center gap-2 overflow-x-auto'>
            <div className='flex items-center gap-1 rounded-lg border p-1'>
              {(Object.keys(DATE_FILTER_LABELS) as DateFilter[]).map(
                (filter) => (
                  <Button
                    key={filter}
                    variant={
                      dateFilter === filter && !period ? 'default' : 'ghost'
                    }
                    size='sm'
                    className='h-7 px-3 text-xs'
                    onClick={() => handleFilterChange(filter)}
                  >
                    {DATE_FILTER_LABELS[filter]}
                    {dateFilter === filter && !period && (
                      <Badge
                        variant='secondary'
                        className='ml-1.5 h-4 px-1 text-[10px]'
                      >
                        {filteredRows.length}
                      </Badge>
                    )}
                  </Button>
                )
              )}
            </div>

            <div className='flex items-center gap-1.5'>
              <Select
                value={period ? String(period.month) : 'all'}
                onValueChange={(value) => {
                  if (value === 'all') {
                    setPeriod(null)
                    return
                  }

                  handleMonthChange(value)
                }}
              >
                <SelectTrigger size='sm' className='h-8 w-[8.75rem] text-xs'>
                  <SelectValue placeholder='Pilih bulan' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>Semua bulan</SelectItem>
                  {MONTH_LABELS.map((label, index) => (
                    <SelectItem key={label} value={String(index + 1)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={String(periodYear)}
                onValueChange={handleYearChange}
              >
                <SelectTrigger size='sm' className='h-8 w-[5.5rem] text-xs'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableYears.map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {period && (
                <Button
                  variant='ghost'
                  size='sm'
                  className='h-8 px-2 text-xs text-muted-foreground'
                  onClick={() => setPeriod(null)}
                >
                  Atur Ulang
                </Button>
              )}
            </div>
          </div>
        }
      />
      <div className='flex flex-wrap items-end gap-2'>
        {viewMode === 'card' && (
          <Select
            value={cardOrder.sort}
            onValueChange={(value) => {
              const ids =
                value === 'manual' && !cardOrder.ids.length
                  ? [...data].sort(compareCards(cardOrder)).map(({ id }) => id)
                  : cardOrder.ids
              saveCardOrder({ sort: value as CardOrder['sort'], ids })
            }}
          >
            <SelectTrigger
              size='sm'
              aria-label='Urutkan kartu aktivitas'
              className='max-w-full text-xs'
            >
              <ArrowUpDown />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='newest'>Tanggal terbaru</SelectItem>
              <SelectItem value='oldest'>Tanggal terlama</SelectItem>
              <SelectItem value='az'>Nama A–Z</SelectItem>
              <SelectItem value='za'>Nama Z–A</SelectItem>
              <SelectItem value='manual'>Urutan manual</SelectItem>
            </SelectContent>
          </Select>
        )}
        <label className='grid min-w-0 gap-1 text-sm font-medium'>
          Rencana Kinerja
          <select
            className='min-h-11 rounded-md border bg-background px-2 font-normal'
            value={rkFilter}
            onChange={(event) => {
              setRkFilter(event.target.value as RkFilter)
              if (pagination.pageIndex) table.setPageIndex(0)
            }}
          >
            <option value='all'>Semua RK</option>
            <option value='linked'>Sudah ada RK</option>
            <option value='unlinked'>Belum ada RK</option>
          </select>
        </label>
        <label className='grid min-w-0 gap-1 text-sm font-medium'>
          Status sinkronisasi KiPApp
          <select
            className='min-h-11 rounded-md border bg-background px-2 font-normal'
            value={syncFilter}
            onChange={(event) => {
              setSyncFilter(event.target.value as SyncFilter)
              if (pagination.pageIndex) table.setPageIndex(0)
            }}
          >
            <option value='all'>Semua status KiPApp</option>
            <optgroup label='Sinkronisasi' disabled={!!syncMessage}>
              <option value='synced'>Sudah tersinkron</option>
              <option value='unsynced'>Belum tersinkron</option>
            </optgroup>
            <optgroup label='Rincian belum tersinkron' disabled={!!syncMessage}>
              <option value='pending'>Menunggu sinkronisasi</option>
              <option value='failed'>{syncLabels.failed}</option>
              <option value='changed'>{syncLabels.changed}</option>
              <option value='uncertain'>{syncLabels.uncertain}</option>
            </optgroup>
          </select>
        </label>
        <Button
          variant='outline'
          size='sm'
          className='h-8 text-xs'
          aria-haspopup='dialog'
          disabled={!filteredRows.length}
          onClick={() => setHistory(filteredRows.map((row) => row.original))}
        >
          <History /> Riwayat KiPApp ({filteredRows.length})
        </Button>
        {syncMessage && (
          <span role='status' className='text-xs text-muted-foreground'>
            KiPApp: {syncMessage}
          </span>
        )}
      </div>
      {history && (
        <KipHistory activities={history} close={() => setHistory(undefined)} />
      )}
      {selectionMode && (
        <div className='flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm'>
          <Check className='h-4 w-4 shrink-0 text-emerald-500' />
          <span className='font-medium tabular-nums'>
            {selectedCount} dipilih
          </span>
          <div className='ms-auto flex items-center gap-1'>
            <Button
              variant='ghost'
              size='sm'
              className='h-7 px-2 text-xs'
              onClick={() => table.toggleAllPageRowsSelected(true)}
            >
              Pilih semua
            </Button>
            <Button
              variant='ghost'
              size='sm'
              className='h-7 px-2 text-xs'
              onClick={() => table.resetRowSelection()}
              disabled={selectedCount === 0}
            >
              Kosongkan
            </Button>
          </div>
        </div>
      )}
      {viewMode === 'table' ? (
        <div className='overflow-x-auto rounded-md border'>
          <Table className='min-w-[600px]'>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    return (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        className={cn(
                          header.column.columnDef.meta?.className,
                          header.column.columnDef.meta?.thClassName
                        )}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className='h-4 w-4' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-[120px]' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-[200px]' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-16' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-16' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-24' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='h-4 w-10' />
                    </TableCell>
                    <TableCell>
                      <Skeleton className='ml-auto h-8 w-8' />
                    </TableCell>
                  </TableRow>
                ))
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                    className='cursor-pointer'
                    onClick={(event) => {
                      const target = event.target as HTMLElement
                      if (
                        target.closest(
                          'button, a, input, [role="menu"], [role="checkbox"]'
                        )
                      ) {
                        return
                      }
                      if (selectionMode) {
                        row.toggleSelected()
                        return
                      }
                      setDetailActivity(row.original)
                    }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          cell.column.columnDef.meta?.className,
                          cell.column.columnDef.meta?.tdClassName
                        )}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={table.getVisibleLeafColumns().length}
                    className='h-24 text-center'
                  >
                    Tidak ada hasil.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : isLoading ? (
        <div className='flex flex-col divide-y divide-border/50 overflow-hidden rounded-xl border bg-card shadow-sm'>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className='flex items-start gap-4 px-5 py-4'>
              <Skeleton className='mt-2 h-2 w-2 shrink-0 rounded-full' />
              <div className='flex flex-1 flex-col gap-3'>
                <div className='flex gap-2'>
                  <Skeleton className='h-5 w-36 rounded-md' />
                  <Skeleton className='h-5 w-16 rounded-md' />
                  <Skeleton className='h-5 w-16 rounded-md' />
                </div>
                <Skeleton className='h-5 w-3/4' />
                <div className='flex gap-4'>
                  <Skeleton className='h-4 w-20' />
                  <Skeleton className='h-4 w-24' />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ActivitiesCards
          table={table}
          teams={teams}
          units={units}
          renderSync={renderSync}
          renderPlan={renderPlan}
          onMove={({ id, beforeId }) => {
            const page = table.getRowModel().rows.map((row) => row.original.id)
            const ids = moveActivityCard(data, cardOrder, page, id, beforeId)
            if (ids) saveCardOrder({ sort: 'manual', ids })
          }}
        />
      )}
      <DataTablePagination table={table} className='mt-auto' />
      <DataTableBulkActions table={table} teams={teams} units={units} />
    </div>
  )
}
