import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { presensiError, previewPresensi, savePresensi } from '../api/presensi'
import type { PresensiRow } from '../lib/presensi'

export function ImportPresensi() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant='outline'
          aria-label='Impor Presensi BPS'
          title='Impor Presensi BPS'
        >
          <ClipboardList /> Presensi
        </Button>
      </DialogTrigger>
      {user && open && (
        <ImportForm
          key={user.id}
          userId={user.id}
          close={() => setOpen(false)}
        />
      )}
    </Dialog>
  )
}

function ImportForm({ userId, close }: { userId: string; close: () => void }) {
  const cache = useQueryClient()
  const [selected, setSelected] = useState(new Set<string>())
  const preview = useMutation({
    mutationFn: (file: File) => previewPresensi(file, userId),
    onSuccess: ({ rows, existing }) =>
      setSelected(
        new Set(
          rows
            .filter((r) => !r.attendance && !existing.has(r.externalId))
            .map((r) => r.externalId)
        )
      ),
  })
  const save = useMutation({
    mutationFn: (rows: PresensiRow[]) => savePresensi(rows, userId),
    onSuccess: (_, rows) => {
      for (const key of ['activities', 'tasks_period', 'stats', 'heatmap'])
        void cache.invalidateQueries({ queryKey: [key] })
      toast.success(`${rows.length} aktivitas diimpor dari Presensi BPS.`)
      close()
    },
  })
  const file = preview.data
  const fresh =
    file?.rows.filter((row) => !file.existing.has(row.externalId)) ?? []
  const error = preview.error ?? save.error
  const busy = preview.isPending || save.isPending
  const all = fresh.length > 0 && fresh.length === selected.size

  return (
    <DialogContent
      className='max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl'
      showCloseButton={!save.isPending}
      onEscapeKeyDown={(event) => {
        if (save.isPending) event.preventDefault()
      }}
      onInteractOutside={(event) => {
        if (save.isPending) event.preventDefault()
      }}
    >
      <DialogHeader>
        <DialogTitle>Impor Presensi BPS</DialogTitle>
        <DialogDescription>
          Pilih CSV atau JSON dari KiPApp → List Aktivitas → Presensi. Pastikan
          berkas milik Anda karena tidak memuat identitas pegawai.
        </DialogDescription>
      </DialogHeader>
      <Input
        type='file'
        aria-label='Berkas Presensi BPS'
        accept='.csv,text/csv,.json,application/json'
        disabled={busy}
        onChange={(e) => {
          const input = e.currentTarget.files?.[0]
          save.reset()
          if (input) preview.mutate(input)
          else preview.reset()
        }}
      />
      {preview.isPending && <p role='status'>Memeriksa berkas dan duplikat…</p>}
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {presensiError(error)}
        </p>
      )}
      {file && (
        <>
          <div className='space-y-1 text-sm' role='status'>
            <strong>{file.period}</strong>
            <p>
              {fresh.length} baru · {file.rows.length - fresh.length} sudah
              diimpor
              {file.repeated > 0 && ` · ${file.repeated} duplikat dalam berkas`}
            </p>
            <p className='text-muted-foreground'>
              Jam catat masuk ke catatan, bukan jam kerja. Log masuk dan pulang
              tidak dicentang otomatis.
            </p>
          </div>
          <div className='overflow-hidden rounded-md border text-sm'>
            <label className='flex items-center gap-3 border-b bg-muted/50 px-3 py-2 font-medium'>
              <input
                type='checkbox'
                className='size-4 accent-primary'
                disabled={!fresh.length || busy}
                checked={all}
                onChange={() =>
                  setSelected(
                    new Set(all ? [] : fresh.map((row) => row.externalId))
                  )
                }
              />
              Pilih semua log baru ({fresh.length})
            </label>
            <ul className='max-h-[34dvh] divide-y overflow-y-auto'>
              {file.rows.map((row) => {
                const key = row.externalId
                const exists = file.existing.has(key)
                return (
                  <li key={key}>
                    <label className='flex items-center gap-3 p-3 hover:bg-muted/30'>
                      <input
                        type='checkbox'
                        className='size-4 shrink-0 accent-primary'
                        disabled={busy || exists}
                        checked={selected.has(key)}
                        onChange={() => {
                          const next = new Set(selected)
                          if (next.has(key)) next.delete(key)
                          else next.add(key)
                          setSelected(next)
                        }}
                      />
                      <span className='min-w-0 wrap-anywhere'>
                        <span className='block text-xs text-muted-foreground'>
                          {row.tanggal} · {row.jamCatat} ·{' '}
                          {exists
                            ? 'Sudah diimpor'
                            : row.attendance
                              ? 'Masuk/pulang'
                              : 'Baru'}
                        </span>
                        {row.deskripsi}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}
      <DialogFooter>
        <Button variant='outline' disabled={save.isPending} onClick={close}>
          Tutup
        </Button>
        <Button
          disabled={busy || !file || !selected.size}
          onClick={() =>
            save.mutate(fresh.filter((row) => selected.has(row.externalId)))
          }
        >
          {save.isPending
            ? 'Mengimpor…'
            : `Impor ${file ? selected.size : 0} aktivitas`}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
