import { useMemo, useRef, useState, type MouseEvent } from 'react'
import { History, ListChecks, Upload } from 'lucide-react'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import type { Activity } from '@/features/activities/data/schema'
import { usePlans } from '../api/rencana'
import { useKipSync } from '../api/sync'
import { prepareKip } from '../lib/export'
import { canSend, syncLabels } from '../lib/sync'
import { ExportKip } from './export-kip'
import { KipHistory } from './kip-history'
import { ReconcileKip } from './reconcile-kip'

export function SyncSummary({
  activities,
  all,
}: {
  activities: Activity[]
  all: Activity[]
}) {
  const [dialog, setDialog] = useState<
    'history' | 'compare' | 'sync' | 'export'
  >()
  const trigger = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  function openDialog(
    event: MouseEvent<HTMLButtonElement>,
    next: NonNullable<typeof dialog>
  ) {
    trigger.current = event.currentTarget
    setDialog(next)
  }
  const { statuses, isError, isLoading, refetch } = useKipSync(activities)
  const userId = useAuth().user?.id
  const plans = usePlans(true)
  const queue = useMemo(() => {
    if (!userId || !plans.data || isError || isLoading) return
    const pending = activities.filter((a) => canSend(statuses.get(a.id)))
    return prepareKip(pending, plans.data, userId)
  }, [activities, statuses, plans.data, userId, isError, isLoading])
  const counts = { synced: 0, pending: 0, failed: 0, changed: 0, uncertain: 0 }
  let unfinished = 0
  let remaining = 0
  for (const activity of activities) {
    const status = statuses.get(activity.id)
    if (status) counts[status]++
    if (!activity.is_done) unfinished++
    else if (canSend(status)) remaining++
  }
  const ready = remaining - (queue?.errors.length ?? 0)
  function close() {
    setDialog(undefined)
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus()
      else heading.current?.focus()
    })
  }
  return (
    <section
      aria-label='Sinkronisasi KiPApp'
      lang='id'
      className='no-print space-y-4 rounded-xl border bg-card p-4 text-base'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 ref={heading} tabIndex={-1} className='text-lg font-semibold'>
          Sinkronisasi KiPApp
        </h3>
        {!isLoading && !isError && (
          <strong className='tabular-nums'>
            {counts.synced} dari {activities.length} tersinkron
          </strong>
        )}
      </div>
      {isError ? (
        <p role='alert'>
          Status belum bisa dimuat. Periksa koneksi internet, lalu coba lagi.{' '}
          <Button
            className='min-h-11'
            variant='outline'
            onClick={() => void refetch()}
          >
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
          {unfinished > 0 && (
            <p>
              {unfinished} aktivitas belum ditandai <strong>Selesai</strong> dan
              tidak masuk antrean sinkronisasi.
            </p>
          )}
          {(counts.changed > 0 || counts.uncertain > 0) && (
            <p>
              {counts.changed + counts.uncertain} aktivitas perlu diperiksa.
              RapiBuol tidak akan menyimpannya ulang.
            </p>
          )}
          {remaining > 0 &&
            (plans.isError ? (
              <p role='alert'>
                Rencana Kinerja belum bisa dimuat.{' '}
                <Button
                  className='min-h-11'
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
                  <strong className='text-lg'>
                    {ready} aktivitas siap disimpan
                  </strong>
                  .
                  {queue.errors.length > 0 &&
                    ` ${queue.errors.length} belum bisa disimpan.`}
                </p>
                {queue.errors.length > 0 && (
                  <details>
                    <summary className='min-h-11 cursor-pointer py-2 font-medium'>
                      Lihat yang perlu diperbaiki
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
          {queue && !plans.isError && ready > 0 ? (
            <Button
              className='min-h-11 w-full text-base sm:w-auto'
              onClick={(event) => openDialog(event, 'sync')}
            >
              <Upload aria-hidden /> Mulai sinkronisasi
            </Button>
          ) : (
            (counts.changed > 0 || counts.uncertain > 0) && (
              <Button
                className='min-h-11 w-full text-base sm:w-auto'
                onClick={(event) => openDialog(event, 'compare')}
              >
                <ListChecks aria-hidden /> Periksa di KiPApp
              </Button>
            )
          )}
        </>
      )}
      {!isLoading && (
        <details className='border-t pt-2'>
          <summary className='min-h-11 cursor-pointer py-2 font-medium'>
            Pilihan lainnya
          </summary>
          <div className='flex flex-wrap gap-2 text-sm'>
            {!isError &&
              Object.entries(syncLabels).map(([key, label]) => (
                <span key={key}>
                  {counts[key as keyof typeof counts]} {label}
                </span>
              ))}
          </div>
          <div className='mt-3 flex flex-wrap gap-2'>
            <Button
              className='min-h-11'
              variant='outline'
              onClick={(event) => openDialog(event, 'history')}
            >
              <History aria-hidden /> Riwayat
            </Button>
            <Button
              className='min-h-11'
              variant='outline'
              onClick={(event) => openDialog(event, 'compare')}
            >
              <ListChecks aria-hidden /> Cocokkan dengan KiPApp
            </Button>
            <Button
              className='min-h-11'
              variant='outline'
              onClick={(event) => openDialog(event, 'export')}
            >
              Ekspor berkas KiPApp
            </Button>
          </div>
        </details>
      )}
      {(dialog === 'sync' || dialog === 'export') && (
        <ExportKip
          activities={activities}
          guided
          close={close}
          fileOnly={dialog === 'export'}
          onReview={() => setDialog('compare')}
        />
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
