import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Activity } from '@/features/activities/data/schema'
import { useKipSync } from '../api/sync'
import { outcomes, syncLabels } from '../lib/sync'
import { ExportKip } from './export-kip'

const timestamp = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'medium',
})

export function KipHistory({
  activities,
  close,
}: {
  activities: Activity[]
  close: () => void
}) {
  const sync = useKipSync(activities, true)
  const latest = useKipSync(activities)
  const [retry, setRetry] = useState<Activity>()
  const selected = new Map(activities.map((a) => [a.id, a]))
  const entries = sync.entries?.filter((e) => selected.has(e.activity_id))
  if (retry) return <ExportKip activities={[retry]} close={close} />
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className='max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>Riwayat sinkronisasi KiPApp</DialogTitle>
          <DialogDescription>
            {activities.length === 1
              ? activities[0].description
              : `${activities.length} aktivitas`}{' '}
            · Waktu setempat. Gunakan Laporan → Cocokkan untuk memeriksa
            kegiatan yang sudah ada.
          </DialogDescription>
        </DialogHeader>
        {sync.isError ? (
          <p role='alert'>
            Riwayat tidak tersedia. Periksa koneksi dan migrasi sinkronisasi.
          </p>
        ) : sync.isLoading ? (
          <p role='status'>Memuat riwayat…</p>
        ) : !entries?.length ? (
          <p>Belum ada riwayat sinkronisasi.</p>
        ) : (
          <ol className='max-h-[55dvh] divide-y overflow-auto text-sm'>
            {entries.map((entry) => {
              const a = selected.get(entry.activity_id)!
              const status =
                sync.latest.get(a.id) === entry && latest.statuses.get(a.id)
              return (
                <li
                  className='space-y-1 py-3 wrap-anywhere'
                  key={`${a.id}-${entry.created_at}-${entry.outcome}`}
                >
                  <div className='flex flex-wrap justify-between gap-2 text-xs text-muted-foreground'>
                    <time dateTime={entry.created_at}>
                      {timestamp.format(new Date(entry.created_at))}
                    </time>
                    {status && <strong>{syncLabels[status]}</strong>}
                  </div>
                  <strong>
                    #{a.id} · {a.description}
                  </strong>
                  <p>{outcomes[entry.outcome]}</p>
                  {entry.remote_id && (
                    <p className='text-xs text-muted-foreground'>
                      ID kegiatan KiPApp: {entry.remote_id}
                    </p>
                  )}
                  {status === 'changed' && (
                    <p>
                      Aktivitas lokal berubah sejak verifikasi. Jangan buat
                      salinan baru.
                    </p>
                  )}
                  {status === 'failed' && (
                    <Button
                      variant='outline'
                      size='sm'
                      onClick={() => setRetry(a)}
                    >
                      Coba ulang
                    </Button>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={close}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
