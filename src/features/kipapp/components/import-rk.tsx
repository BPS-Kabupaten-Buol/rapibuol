import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileUp } from 'lucide-react'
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
import { importPlans, usePlans } from '../api/rencana'
import { comparePlans, parsePlans, type Plan } from '../lib/rencana'

export function ImportRK({ compact = true }: { compact?: boolean }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={compact ? 'outline' : 'default'}
          title='Impor RK KiPApp'
          aria-label='Impor RK KiPApp'
        >
          <FileUp />
          {compact ? (
            <span>
              RK<span className='max-sm:hidden'> KiPApp</span>
            </span>
          ) : (
            'Impor RK'
          )}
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
  const plans = usePlans(true)
  const [file, setFile] = useState<Plan[]>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const rows = file && plans.data ? comparePlans(file, plans.data) : []
  const changed = rows.filter((row) => row.status !== 'Sama')
  const updates = rows.filter((row) => row.status === 'Berubah').length
  const save = useMutation({
    mutationFn: importPlans,
    onSuccess: async (_, saved) => {
      await cache.invalidateQueries({ queryKey: ['kip-rk', userId] })
      toast.success(`${saved.length} RK disimpan.`)
      close()
    },
    onError: () =>
      toast.error('Impor RK gagal. Periksa koneksi dan izin akun.'),
  })

  async function preview(input: File | undefined) {
    setFile(undefined)
    setError('')
    if (!input) return
    if (input.size > 2 * 1024 * 1024)
      return setError('Ukuran berkas maksimal 2 MB.')
    setReading(true)
    try {
      setFile(parsePlans(await input.text(), userId))
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? 'JSON tidak valid.'
          : err instanceof Error
            ? err.message
            : 'Berkas tidak dapat dibaca.'
      )
    } finally {
      setReading(false)
    }
  }

  return (
    <DialogContent className='max-h-[90dvh] overflow-y-auto sm:max-w-xl'>
      <DialogHeader>
        <DialogTitle>Impor Rencana Kinerja</DialogTitle>
        <DialogDescription>
          Pilih CSV atau JSON dari Ekspor RK KiPApp. Pastikan berkas milik Anda
          karena berkas tidak memuat identitas pegawai.
        </DialogDescription>
      </DialogHeader>
      <Input
        type='file'
        aria-label='Berkas RK KiPApp'
        accept='.csv,text/csv,.json,application/json'
        disabled={reading || save.isPending}
        onChange={(e) => void preview(e.target.files?.[0])}
      />
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error}
        </p>
      )}
      {plans.isError && (
        <p role='alert'>
          RK tidak dapat dimuat. Periksa koneksi dan migrasi KiPApp di Supabase.
        </p>
      )}
      {file && rows.length > 0 && (
        <>
          <div className='text-sm' role='status'>
            <strong>
              {file[0].periode} · {file[0].tahun}
            </strong>
            <p>
              {changed.length - updates} baru · {updates} berubah ·{' '}
              {rows.length - changed.length} sama
            </p>
            {updates > 0 && (
              <p>
                Perubahan berlaku juga untuk aktivitas yang sudah ditautkan. RK
                lain tidak dihapus.
              </p>
            )}
          </div>
          <ul className='max-h-[40dvh] divide-y overflow-y-auto rounded-md border text-sm'>
            {rows.map(({ plan, status, old }) => (
              <li key={plan.kip_rk_id} className='space-y-1 p-3 wrap-anywhere'>
                <p className='text-xs text-muted-foreground'>
                  {status} · {plan.jenis} · #{plan.kip_rk_id} ·{' '}
                  {plan.jumlah_iki} IKI
                </p>
                <p>{plan.nama}</p>
                {status === 'Berubah' && old && (
                  <p className='text-muted-foreground'>
                    Sebelumnya: {old.nama} · {old.jenis} · {old.jumlah_iki} IKI
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <DialogFooter>
        <Button variant='outline' onClick={close}>
          Tutup
        </Button>
        <Button
          disabled={
            !changed.length ||
            plans.isFetching ||
            plans.isError ||
            save.isPending
          }
          onClick={() => save.mutate(changed.map((r) => r.plan))}
        >
          {save.isPending ? 'Menyimpan…' : `Simpan ${changed.length} RK`}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
