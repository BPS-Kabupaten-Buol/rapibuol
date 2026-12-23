import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/context/auth-provider'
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
import { usePlans } from '../api/rencana'
import { recordSync, syncKey, useKipSync, type SyncWrite } from '../api/sync'
import { compareKip } from '../lib/sync'
import { EditKip } from './edit-kip'
import { KipConnection } from './kip-connection'

export function ReconcileKip({
  activities,
  all,
  close,
}: {
  activities: Activity[]
  all: Activity[]
  close: () => void
}) {
  const userId = useAuth().user?.id ?? ''
  const plans = usePlans(true)
  const sync = useKipSync(activities)
  const cache = useQueryClient()
  const [selected, setSelected] = useState(new Set<number>())
  const [editing, setEditing] = useState(false)
  const preview = useMutation({
    mutationFn: async (file: File) => {
      if (!plans.data || file.size > 2 * 1024 * 1024)
        throw new Error('Data tidak tersedia atau melebihi 2 MB.')
      return compareKip(
        JSON.parse(await file.text()),
        all,
        activities,
        plans.data,
        userId,
        sync.latest
      )
    },
  })
  const save = useMutation({
    mutationFn: (updates: SyncWrite[]) =>
      recordSync(userId, crypto.randomUUID(), updates),
    onSuccess: (_, updates) => {
      toast.success(
        `Status ${updates.length} aktivitas diperbarui tanpa mengirim kegiatan.`
      )
      close()
    },
    onSettled: () => cache.invalidateQueries({ queryKey: syncKey(userId) }),
  })
  const data = preview.data
  const matches =
    data?.rows.filter((r) => r.action === 'matched' && !r.replaces) ?? []
  const updates: SyncWrite[] =
    data?.rows.flatMap((r) =>
      r.action && selected.has(r.activity.id)
        ? [
            {
              activity: r.activity,
              outcome: r.action,
              identity: r.identity,
              replaces: r.replaces,
            },
          ]
        : []
    ) ?? []
  const retry = updates.filter((r) => r.outcome === 'absent').length
  const relink = updates.filter(
    (r) => r.outcome === 'matched' && r.replaces
  ).length
  const busy =
    save.isPending || preview.isPending || plans.isFetching || sync.isLoading
  const unavailable = sync.isError || plans.isError
  const edits = data?.rows.flatMap((row) => (row.edit ? [row.edit] : [])) ?? []
  if (editing && data)
    return (
      <EditKip
        edits={edits}
        tahun={data.tahun}
        periode={data.periode}
        back={() => setEditing(false)}
        close={close}
      />
    )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) close()
      }}
    >
      <DialogContent
        className='max-h-[90dvh] grid-cols-1 overflow-auto sm:max-w-2xl'
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle>Cocokkan dengan KiPApp</DialogTitle>
          <DialogDescription>
            Bandingkan kegiatan Pelaksanaan dengan {activities.length} aktivitas
            laporan ini. Tandai pasangan yang cocok atau tinjau perubahan
            sebelum memperbarui KiPApp.
          </DialogDescription>
        </DialogHeader>
        <KipConnection
          source='reconcile'
          disabled={busy || unavailable}
          onPreview={(file) => {
            setSelected(new Set())
            save.reset()
            if (file) preview.mutate(file)
            else preview.reset()
          }}
        />
        {unavailable && (
          <p role='alert'>
            RK atau riwayat tidak tersedia. Muat ulang RapiBuol.
          </p>
        )}
        {(save.error || preview.error) && (
          <p role='alert' className='text-sm text-destructive'>
            {save.error?.message ?? preview.error?.message}
          </p>
        )}
        {data && (
          <div className='space-y-2 text-sm'>
            <strong>
              {data.periode} · {data.tahun}
            </strong>
            <p role='status'>
              {data.total} kegiatan KiPApp · {matches.length} cocok ·{' '}
              {data.rows.length - matches.length} lainnya ·{' '}
              {activities.length - data.rows.length} tanpa RK periode ini
            </p>
            {!data.rows.length ? (
              <p>
                Pilih periode yang sesuai atau tetapkan RK di Aktivitas terlebih
                dahulu.
              </p>
            ) : (
              <>
                <p className='text-muted-foreground'>
                  Menandai pasangan hanya memperbarui status RapiBuol. Untuk
                  mengedit kegiatan lama, pilih Tinjau perubahan.
                </p>
                <p className='flex flex-wrap gap-x-3 font-medium'>
                  {(['conflict', 'remote', 'local', 'missing'] as const).map(
                    (kind) => {
                      const count = data.rows.filter(
                        (row) => row.change === kind
                      ).length
                      return count ? (
                        <span
                          key={kind}
                          className={
                            kind === 'conflict' ? 'text-destructive' : undefined
                          }
                        >
                          {count}{' '}
                          {
                            {
                              conflict: 'konflik',
                              remote: 'diubah di KiPApp',
                              local: 'diubah di RapiBuol',
                              missing: 'ID tidak ditemukan',
                            }[kind]
                          }
                        </span>
                      ) : null
                    }
                  )}
                </p>
                {edits.length > 0 && (
                  <Button
                    className='w-full'
                    disabled={busy || unavailable}
                    onClick={() => setEditing(true)}
                  >
                    Tinjau perubahan ({edits.length})
                  </Button>
                )}
                <div className='rounded-md border'>
                  {matches.length > 0 && (
                    <label className='flex items-center gap-3 border-b bg-muted/50 p-3 font-medium'>
                      <input
                        type='checkbox'
                        className='size-4 accent-primary'
                        disabled={busy}
                        checked={matches.every((r) =>
                          selected.has(r.activity.id)
                        )}
                        onChange={(event) => {
                          const next = new Set(selected)
                          for (const { activity } of matches) {
                            if (event.target.checked) next.add(activity.id)
                            else next.delete(activity.id)
                          }
                          setSelected(next)
                        }}
                      />
                      Pilih semua yang cocok ({matches.length})
                    </label>
                  )}
                  <ul className='max-h-[34dvh] divide-y overflow-auto'>
                    {data.rows.map(
                      ({ activity: a, rk, remote, reason, action, change }) => (
                        <li key={a.id}>
                          <label className='flex items-start gap-3 p-3'>
                            <input
                              type='checkbox'
                              className='mt-1 size-4 shrink-0 accent-primary'
                              checked={selected.has(a.id)}
                              disabled={busy || !action}
                              onChange={(event) => {
                                const next = new Set(selected)
                                if (event.target.checked) next.add(a.id)
                                else next.delete(a.id)
                                setSelected(next)
                              }}
                            />
                            <span className='grid min-w-0 gap-1 wrap-anywhere'>
                              <span className='text-xs text-muted-foreground'>
                                RK #{rk} · {a.date}
                                {a.end_date && ` s.d. ${a.end_date}`}
                              </span>
                              <strong>{a.description}</strong>
                              <span
                                className={
                                  change === 'conflict'
                                    ? 'font-medium text-destructive'
                                    : 'font-medium'
                                }
                              >
                                {reason}
                              </span>
                              {remote && (
                                <span className='text-xs text-muted-foreground'>
                                  ID KiPApp {remote.remote_id} ·{' '}
                                  {remote.progres == null
                                    ? 'Tanpa progres'
                                    : `${remote.progres}%`}
                                  {remote.jamMulai &&
                                    ` · ${remote.jamMulai}–${remote.jamSelesai}`}
                                  {remote.dikirim &&
                                    ' · Sudah dikirim untuk penilaian'}
                                  <br />
                                  KiPApp: {remote.capaian ||
                                    'Tanpa capaian'} ·{' '}
                                  {remote.dataDukung || 'Tanpa bukti'}
                                </span>
                              )}
                              {action === 'absent' && (
                                <span>
                                  Izinkan kirim ulang hanya jika kegiatan sudah
                                  dihapus atau belum tersimpan. Setelah itu
                                  pilih Sinkronkan di Laporan.
                                </span>
                              )}
                            </span>
                          </label>
                        </li>
                      )
                    )}
                  </ul>
                </div>
              </>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant='outline' disabled={save.isPending} onClick={close}>
            Batal
          </Button>
          <Button
            disabled={busy || unavailable || !updates.length}
            onClick={() => save.mutate(updates)}
          >
            {retry === updates.length && retry > 0
              ? `Izinkan kirim ulang (${retry})`
              : relink === updates.length && relink > 0
                ? `Tautkan ID baru (${relink})`
                : retry || relink
                  ? `Perbarui ${updates.length} status`
                  : `Tandai ${updates.length} tersinkron`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
