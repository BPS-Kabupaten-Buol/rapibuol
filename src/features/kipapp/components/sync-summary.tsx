import { useState } from 'react'
import { History, ListChecks, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Activity } from '@/features/activities/data/schema'
import { useKipSync } from '../api/sync'
import { syncLabels } from '../lib/sync'
import { KipHistory } from './kip-history'
import { ReconcileKip } from './reconcile-kip'

export function SyncSummary({
  activities,
  all,
  openExport,
}: {
  activities: Activity[]
  all: Activity[]
  openExport: () => void
}) {
  const [dialog, setDialog] = useState<'history' | 'compare'>()
  const { statuses, isError, isLoading, refetch } = useKipSync(activities)
  const counts = { synced: 0, pending: 0, failed: 0, changed: 0, uncertain: 0 }
  for (const value of statuses.values()) counts[value]++
  const remaining = counts.pending + counts.failed
  const close = () => setDialog(undefined)
  return (
    <section
      aria-label='Sinkronisasi KiPApp'
      className='no-print space-y-3 rounded-xl border bg-card p-4 text-sm'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='font-semibold'>Sinkronisasi KiPApp</h3>
        {!isLoading && !isError && (
          <strong className='tabular-nums'>
            {counts.synced} dari {activities.length} tersinkron
          </strong>
        )}
      </div>
      {isError ? (
        <p role='alert'>
          Status tidak tersedia. Periksa koneksi dan migrasi sinkronisasi.{' '}
          <Button size='sm' variant='outline' onClick={() => void refetch()}>
            Muat ulang
          </Button>
        </p>
      ) : isLoading ? (
        <p role='status'>Memuat status…</p>
      ) : (
        <>
          <progress
            className='block h-2 w-full accent-primary'
            aria-label='Aktivitas tersinkron'
            value={counts.synced}
            max={activities.length}
          />
          <div className='flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground'>
            {Object.entries(syncLabels).map(([key, label]) => (
              <span key={key}>
                <b className='text-foreground'>
                  {counts[key as keyof typeof counts]}
                </b>{' '}
                {label}
              </span>
            ))}
          </div>
          {(counts.changed > 0 || counts.uncertain > 0) && (
            <p>
              Aktivitas yang diubah atau perlu diperiksa tidak dikirim ulang.
              Cocokkan dengan daftar KiPApp terlebih dahulu.
            </p>
          )}
          <div className='flex flex-wrap gap-2'>
            <Button
              size='sm'
              variant='outline'
              onClick={() => setDialog('history')}
            >
              <History /> Riwayat
            </Button>
            <Button
              size='sm'
              variant='outline'
              onClick={() => setDialog('compare')}
            >
              <ListChecks /> Cocokkan dengan KiPApp
            </Button>
            {remaining > 0 && (
              <Button
                size='sm'
                className='w-full sm:ms-auto sm:w-auto'
                onClick={openExport}
              >
                <Upload /> Sinkronkan {remaining} aktivitas tersisa
              </Button>
            )}
          </div>
        </>
      )}
      {dialog === 'history' && (
        <KipHistory activities={activities} close={close} />
      )}
      {dialog === 'compare' && (
        <ReconcileKip activities={activities} all={all} close={close} />
      )}
    </section>
  )
}
