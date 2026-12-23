import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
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
import { editFields, type KipEdit } from '../lib/sync'
import { useKipSave } from './use-kip-save'

export function EditKip({
  edits,
  tahun,
  periode,
  back,
  close,
}: {
  edits: KipEdit[]
  tahun: number
  periode: string
  back: () => void
  close: () => void
}) {
  const { user } = useAuth()
  const { save, saving, status, batch, incompatible } = useKipSave(
    user?.id ?? ''
  )
  const [selected, setSelected] = useState(new Set<number>())
  const [confirmed, setConfirmed] = useState(false)
  const chosen = edits.filter((e) => selected.has(e.activity.id))
  const overwrite = chosen.filter((e) => e.overwrite).length
  const safe = edits.filter((e) => !e.overwrite)
  const frozen = !!batch
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close()
      }}
    >
      <DialogContent
        className='flex max-h-[92dvh] flex-col gap-3 overflow-auto p-4 sm:max-w-2xl sm:p-6'
        showCloseButton={!saving}
      >
        <DialogHeader>
          <DialogTitle>Perbarui ke KiPApp</DialogTitle>
          <DialogDescription>
            {periode} · {tahun}. Pilih perubahan yang ingin disimpan pada
            kegiatan lama. Tidak ada kegiatan baru atau pengiriman untuk
            penilaian.
          </DialogDescription>
        </DialogHeader>
        <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
          <strong>
            {chosen.length} dari {edits.length} dipilih
          </strong>
          {safe.length > 0 && (
            <Button
              type='button'
              size='sm'
              variant='outline'
              disabled={frozen}
              onClick={() => {
                setConfirmed(false)
                setSelected(new Set(safe.map((e) => e.activity.id)))
              }}
            >
              Pilih perubahan lokal ({safe.length})
            </Button>
          )}
        </div>
        <ul className='min-h-40 divide-y overflow-y-auto rounded-lg border text-sm'>
          {edits.map((edit) => {
            const { activity, before, overwrite: risk } = edit
            return (
              <li key={activity.id} className='space-y-2 p-3 wrap-anywhere'>
                <label className='flex cursor-pointer items-start gap-3'>
                  <input
                    type='checkbox'
                    className='mt-1 size-4 shrink-0 accent-primary'
                    checked={selected.has(activity.id)}
                    disabled={frozen}
                    onChange={(event) => {
                      const next = new Set(selected)
                      if (event.target.checked) next.add(activity.id)
                      else next.delete(activity.id)
                      setSelected(next)
                      setConfirmed(false)
                    }}
                  />
                  <span className='grid gap-1'>
                    <span className='font-medium'>{activity.description}</span>
                    <span className='text-xs text-muted-foreground'>
                      {activity.date} · ID KiPApp {before.remote_id}
                    </span>
                    {risk && (
                      <span className='font-medium text-destructive'>
                        KiPApp juga berubah. Nilai di sana akan ditimpa.
                      </span>
                    )}
                  </span>
                </label>
                <div className='grid grid-cols-[1fr_auto_1fr] items-start gap-x-2 gap-y-1.5 rounded-md bg-muted/50 p-2 text-xs sm:text-sm'>
                  <span className='text-muted-foreground'>KiPApp sekarang</span>
                  <ArrowRight className='size-4' aria-hidden />
                  <strong>RapiBuol baru</strong>
                  {editFields(edit).map(([name, from, to]) => (
                    <div key={name} className='contents'>
                      <span className='col-span-3 border-t pt-1.5 text-xs font-medium text-muted-foreground'>
                        {name}
                      </span>
                      <span className='min-w-0 whitespace-pre-wrap'>
                        {from || 'Kosong'}
                      </span>
                      <span className='col-start-3 min-w-0 font-medium whitespace-pre-wrap'>
                        {to || 'Kosong'}
                      </span>
                    </div>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
        {overwrite > 0 && (
          <label className='flex items-start gap-2 text-sm font-medium text-destructive'>
            <input
              type='checkbox'
              disabled={frozen}
              className='mt-0.5 size-4 shrink-0'
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Saya setuju menimpa perubahan di KiPApp pada {overwrite} kegiatan
            dengan nilai RapiBuol.
          </label>
        )}
        {status && (
          <p role='status' className='rounded-md bg-muted p-2 text-sm'>
            {status}
          </p>
        )}
        <DialogFooter>
          <Button
            variant='outline'
            disabled={saving}
            onClick={frozen ? close : back}
          >
            {frozen ? 'Tutup' : 'Kembali'}
          </Button>
          <Button
            type='button'
            data-kip-save
            disabled={
              !user ||
              incompatible ||
              frozen ||
              !chosen.length ||
              (!!overwrite && !confirmed)
            }
            onClick={(e) =>
              save(
                e.currentTarget,
                {
                  version: 1,
                  tahun,
                  periode,
                  activities: chosen.map((edit) => edit.after),
                },
                chosen.map((edit) => edit.activity),
                chosen
              )
            }
          >
            {saving ? 'Memperbarui…' : `Perbarui ${chosen.length} kegiatan`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
