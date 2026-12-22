import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { changePlan, planActivities } from '../api/rencana'
import {
  periodLabel,
  planChanges,
  type ManagedPlan,
  type SavedPlan,
  type Plan,
} from '../lib/rencana'

export type PlanAction = {
  kind: 'links' | 'edit' | 'delete'
  plan: ManagedPlan
}

export function PlanDialog({
  action,
  close,
}: {
  action: PlanAction
  close: () => void
}) {
  const { plan, kind } = action
  const cache = useQueryClient()
  const [name, setName] = useState(plan.nama)
  const [type, setType] = useState<string>(plan.jenis)
  const [count, setCount] = useState(String(plan.jumlah_iki))
  const changes = planChanges.safeParse({
    nama: name,
    jenis: type,
    jumlah_iki: count === '' ? null : Number(count),
  })
  const unchanged =
    name.trim() === plan.nama &&
    type === plan.jenis &&
    Number(count) === plan.jumlah_iki
  const save = useMutation({
    mutationFn: (values: Pick<Plan, 'nama' | 'jenis' | 'jumlah_iki'> | null) =>
      changePlan(plan, values),
    onSuccess: () => {
      toast.success(
        kind === 'delete'
          ? 'RK dihapus dari RapiBuol.'
          : 'Perubahan RK disimpan.'
      )
      close()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () =>
      cache.invalidateQueries({ queryKey: ['kip-rk', plan.user_id] }),
  })
  function onOpenChange(open: boolean) {
    if (!open && !save.isPending) close()
  }
  if (kind === 'delete')
    return (
      <ConfirmDialog
        open
        destructive
        title='Hapus RK dari RapiBuol?'
        desc={
          <div className='space-y-2 text-sm wrap-anywhere'>
            <p className='font-medium'>
              {plan.nama} (#{plan.kip_rk_id})
            </p>
            <p>{periodLabel(plan)}</p>
            <p>
              Data di KiPApp tidak akan berubah. RK ini dapat diimpor kembali.
            </p>
          </div>
        }
        cancelBtnText='Batal'
        confirmText='Hapus RK'
        onOpenChange={onOpenChange}
        isLoading={save.isPending}
        handleConfirm={() => save.mutate(null)}
      />
    )

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        className='max-h-[90dvh] grid-cols-1 overflow-y-auto'
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle>
            {kind === 'edit' ? 'Edit RK KiPApp' : 'Aktivitas terkait'}
          </DialogTitle>
          <DialogDescription className='wrap-anywhere'>
            #{plan.kip_rk_id} · {periodLabel(plan)}
          </DialogDescription>
        </DialogHeader>
        {kind === 'links' ? (
          <LinkedActivities plan={plan} close={close} />
        ) : (
          <form
            className='grid gap-4 text-sm'
            onSubmit={(event) => {
              event.preventDefault()
              if (changes.success && !unchanged && !save.isPending)
                save.mutate(changes.data)
            }}
          >
            <label className='grid gap-2'>
              Nama RK
              <Textarea
                required
                maxLength={4000}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className='grid grid-cols-2 gap-3'>
              <label className='grid gap-2'>
                Jenis
                <select
                  className='h-9 rounded-md border bg-background px-2'
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option>Utama</option>
                  <option>Tambahan</option>
                </select>
              </label>
              <label className='grid gap-2'>
                Jumlah IKI
                <Input
                  type='number'
                  min={0}
                  max={2147483647}
                  required
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                />
              </label>
            </div>
            <p className='text-muted-foreground'>
              Perubahan berlaku pada semua aktivitas terkait di RapiBuol. Nama
              harus sama dengan KiPApp agar pengisian otomatis berhasil. Impor
              ulang dapat menimpa perubahan ini.
            </p>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                disabled={save.isPending}
                onClick={close}
              >
                Batal
              </Button>
              <Button
                type='submit'
                disabled={!changes.success || unchanged || save.isPending}
              >
                Simpan perubahan
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function LinkedActivities({
  plan,
  close,
}: {
  plan: SavedPlan
  close: () => void
}) {
  const result = useQuery({
    queryKey: ['kip-rk', plan.user_id, 'activities', plan.id],
    queryFn: () => planActivities(plan.user_id, plan.id),
    staleTime: 0,
  })
  return (
    <>
      <p className='text-sm font-medium wrap-anywhere'>{plan.nama}</p>
      {result.isError ? (
        <p role='alert'>Aktivitas tidak dapat dimuat.</p>
      ) : !result.data ? (
        <p role='status'>Memuat aktivitas…</p>
      ) : result.data.length ? (
        <>
          <ul className='max-h-[42dvh] divide-y overflow-y-auto rounded-md border text-sm'>
            {result.data.map((item) => (
              <li key={item.id} className='space-y-1 p-3 wrap-anywhere'>
                <p className='text-xs text-muted-foreground'>{item.date}</p>
                {item.description}
              </li>
            ))}
          </ul>
          <p className='text-sm text-muted-foreground'>
            Untuk menghapus RK ini, pindahkan aktivitas melalui Aktivitas →
            Pilih → Tetapkan RK.
          </p>
        </>
      ) : (
        <p className='text-sm text-muted-foreground'>
          Belum ada aktivitas untuk RK ini.
        </p>
      )}
      <DialogFooter>
        <Button variant='outline' onClick={close}>
          Tutup
        </Button>
      </DialogFooter>
    </>
  )
}
