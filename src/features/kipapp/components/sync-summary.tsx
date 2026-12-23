import { useMemo, useState } from 'react'
import { History, ListChecks, Upload } from 'lucide-react'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import type { Activity } from '@/features/activities/data/schema'
import { usePlans } from '../api/rencana'
import { useKipSync } from '../api/sync'
import { prepareKip } from '../lib/export'
import { canSend, syncLabels } from '../lib/sync'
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
  const userId = useAuth().user?.id
  const plans = usePlans(true)
  const queue = useMemo(() => {
    if (!userId || !plans.data || isError || isLoading) return
    const pending = activities.filter((a) => canSend(statuses.get(a.id)))
    return prepareKip(pending, plans.data, userId)
  }, [activities, statuses, plans.data, userId, isError, isLoading])
  const counts = { synced: 0, pending: 0, failed: 0, changed: 0, uncertain: 0 }
  for (const value of statuses.values()) counts[value]++
  const remaining = counts.pending + counts.failed
  const ready = remaining - (queue?.errors.length ?? 0)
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
          {remaining > 0 &&
            (plans.isError ? (
              <p role='alert'>
                RK gagal dimuat.{' '}
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => void plans.refetch()}
                >
                  Muat ulang RK
                </Button>
              </p>
            ) : !queue ? (
              <p role='status'>Memeriksa kelengkapan aktivitas…</p>
            ) : (
              <>
                <p>
                  <strong>{ready} aktivitas siap</strong> dari {remaining} yang
                  belum tersinkron atau gagal.{' '}
                  {queue.groups.size > 1 &&
                    'Pilih satu periode SKP di pratinjau.'}
                </p>
                {queue.errors.length > 0 && (
                  <details>
                    <summary className='cursor-pointer font-medium'>
                      {queue.errors.length} dilewati · Lihat alasannya
                    </summary>
                    <ul className='mt-2 max-h-48 space-y-1 overflow-auto wrap-anywhere text-muted-foreground'>
                      {queue.errors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ))}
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
            {queue && !plans.isError && ready > 0 && (
              <Button
                size='sm'
                className='w-full sm:ms-auto sm:w-auto'
                onClick={openExport}
              >
                <Upload /> Sinkronkan yang siap ({ready})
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
