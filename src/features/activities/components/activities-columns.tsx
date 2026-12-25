import { format } from 'date-fns'
import { type ColumnDef } from '@tanstack/react-table'
import { ClipboardList, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTableColumnHeader } from '@/components/data-table'
import { type Team } from '@/features/teams/api/teams'
import { type Unit } from '@/features/units/api/units'
import { statuses } from '../data/data'
import { type Activity } from '../data/schema'
import { getActivityAchievement } from '../lib/activity-achievement'
import { ActivityDoneToggle } from './activity-done-toggle'
import { ActivityProgress } from './activity-progress'
import { DataTableRowActions } from './data-table-row-actions'
import { SubtaskSummary } from './subtask-summary'

function truncateUrl(url: string, maxLength = 30): string {
  try {
    const parsed = new URL(url)
    const domain =
      parsed.hostname + (parsed.pathname.length > 1 ? parsed.pathname : '')
    if (domain.length > maxLength) {
      return domain.slice(0, maxLength - 3) + '...'
    }
    return domain
  } catch {
    return url.length > maxLength ? url.slice(0, maxLength - 3) + '...' : url
  }
}

export const activitiesColumns = (
  teams: Team[],
  units: Unit[],
  selectionMode: boolean,
  renderSync: (activity: Activity) => React.ReactNode,
  renderPlan: (activity: Activity) => React.ReactNode
): ColumnDef<Activity>[] => [
  {
    id: 'select',
    header: ({ table }) =>
      selectionMode ? (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label='Pilih semua'
          className='translate-y-[2px]'
        />
      ) : (
        <span className='sr-only'>Selesai</span>
      ),
    cell: ({ row }) =>
      selectionMode ? (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label='Pilih aktivitas'
          className='translate-y-[2px]'
        />
      ) : (
        <ActivityDoneToggle activity={row.original} />
      ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: 'description',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Deskripsi' />
    ),
    meta: {
      className: 'ps-1 min-w-[350px]',
      tdClassName: 'ps-4',
    },
    cell: ({ row }) => {
      const isDone = row.original.is_done

      return (
        <div className='flex items-start gap-3 py-1'>
          {/* Menggunakan items-start agar icon tetap di atas jika teks panjang */}
          <div className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10'>
            <ClipboardList className='h-4 w-4 text-primary' />
          </div>

          {/* Gunakan whitespace-normal agar teks bisa wrap ke bawah */}
          {/* Atau gunakan line-clamp-2 jika ingin membatasi hanya 2 baris */}
          <div className='flex max-w-xl min-w-0 flex-col'>
            <span
              className={cn(
                'leading-tight font-medium break-words whitespace-normal',
                isDone && 'text-muted-foreground line-through'
              )}
            >
              {row.getValue('description')}
            </span>
            <div className='mt-2'>{renderPlan(row.original)}</div>
            <SubtaskSummary activityId={row.original.id} />
          </div>
        </div>
      )
    },
  },
  {
    id: 'kipapp',
    header: 'Status KiPApp',
    meta: { className: 'min-w-44' },
    cell: ({ row }) => renderSync(row.original),
  },
  {
    accessorKey: 'date',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Tanggal' />
    ),
    meta: {
      className: 'w-[140px]',
    },
    cell: ({ row }) => {
      const dateVal = row.getValue('date')
      return (
        <div className='text-center'>
          {dateVal ? format(new Date(dateVal as string), 'PPP') : '-'}
        </div>
      )
    },
  },
  {
    accessorKey: 'end_date',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Tanggal Berakhir' />
    ),
    meta: {
      className: 'w-[140px]',
    },
    cell: ({ row }) => {
      const endDateVal = row.original.end_date
      return (
        <div className='text-center'>
          {endDateVal ? format(new Date(endDateVal), 'PPP') : '-'}
        </div>
      )
    },
  },
  {
    accessorKey: 'volume',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Target' />
    ),
    meta: {
      className: 'w-[100px] text-center',
      thClassName: 'text-center',
    },
    cell: ({ row }) => (
      <div className='text-center'>{row.getValue('volume') ?? '-'}</div>
    ),
  },
  {
    accessorKey: 'realization',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Realisasi' />
    ),
    cell: ({ row }) => (
      <div className='text-center'>{row.original.realization ?? 0}</div>
    ),
  },
  {
    id: 'achievement',
    accessorFn: (activity) =>
      getActivityAchievement(activity.volume, activity.realization),
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Capaian' />
    ),
    cell: ({ row }) => (
      <ActivityProgress
        target={row.original.volume}
        realization={row.original.realization}
        className='min-w-40'
      />
    ),
  },
  {
    accessorKey: 'unit',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Satuan' />
    ),
    meta: {
      className: 'w-[120px]',
    },
    cell: ({ row }) => {
      const unitId = row.getValue('unit')
      const unit = unitId ? units.find((u) => u.id === unitId) : null
      return <div>{unit ? unit.name : '-'}</div>
    },
  },
  {
    accessorKey: 'start_time',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title='Jam Mulai'
        className='w-full justify-center'
      />
    ),
    meta: {
      className: 'w-[100px] text-center',
      thClassName: 'text-center',
    },
    cell: ({ row }) => (
      <div className='text-center'>{row.original.start_time || '-'}</div>
    ),
  },
  {
    accessorKey: 'end_time',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title='Jam Selesai'
        className='w-full justify-center'
      />
    ),
    meta: {
      className: 'w-[100px] text-center',
      thClassName: 'text-center',
    },
    cell: ({ row }) => (
      <div className='text-center'>{row.original.end_time || '-'}</div>
    ),
  },
  {
    accessorKey: 'assignor',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Pemberi Tugas' />
    ),
    meta: {
      className: 'w-[140px]',
    },
    cell: ({ row }) => {
      const team = teams.find((t) => t.id === row.getValue('assignor'))
      return <div>{team ? team.name : '-'}</div>
    },
  },
  {
    accessorKey: 'link_bukti_dukung',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Bukti Dukung' />
    ),
    meta: {
      className: 'w-[140px]',
    },
    cell: ({ row }) => {
      const url = row.original.link_bukti_dukung
      if (!url) return <div>-</div>
      return (
        <div className='text-left'>
          <a
            href={url}
            target='_blank'
            rel='noreferrer'
            className='hover:text-blue-500 hover:underline'
            title={url}
          >
            {truncateUrl(url)}
          </a>
        </div>
      )
    },
  },
  {
    accessorKey: 'coordinates',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Koordinat' />
    ),
    meta: {
      className: 'w-[140px]',
    },
    cell: ({ row }) => {
      const coordinates = row.original.coordinates
      if (!coordinates) return <div>-</div>
      return (
        <div className='text-left'>
          <a
            href={`https://www.google.com/maps/search/${coordinates}`}
            target='_blank'
            rel='noreferrer'
            className='hover:text-blue-500 hover:underline'
            title={coordinates}
          >
            <MapPin className='mr-1 inline h-4 w-4' />
            {coordinates}
          </a>
        </div>
      )
    },
  },
  {
    accessorKey: 'is_done',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Status' />
    ),
    cell: ({ row }) => {
      const status = statuses.find(
        (status) => status.value === row.getValue('is_done')
      )

      if (!status) return null

      return (
        <div className='flex w-[120px] items-center gap-2'>
          {status.icon && (
            <status.icon
              className={`size-4 ${row.getValue('is_done') ? 'text-green-500' : 'text-yellow-500'}`}
            />
          )}
          <span>{status.label}</span>
        </div>
      )
    },
  },
  {
    id: 'actions',
    cell: ({ row }) => (
      <DataTableRowActions
        row={row}
        unitName={units.find((u) => u.id === row.original.unit)?.name ?? null}
        teamName={
          teams.find((t) => t.id === row.original.assignor)?.name ?? null
        }
      />
    ),
  },
]
