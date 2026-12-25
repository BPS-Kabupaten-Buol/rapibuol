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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { changePlan, planActivities } from '../api/rencana'
import {
  periodLabel,
  planChanges,
  type ManagedPlan,
  type SavedPlan,
  type Plan,
} from '../lib/rencana'
import { KipActivityEdit, type KipEditSelection } from './kip-activity-edit'

export type PlanAction = {
  kind: 'links' | 'edit'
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
    mutationFn: (values: Pick<Plan, 'nama' | 'jenis' | 'jumlah_iki'>) =>
      changePlan(plan, values),
    onSuccess: () => {
      toast.success('Perubahan RK disimpan.')
      close()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () =>
      cache.invalidateQueries({ queryKey: ['kip-rk', plan.user_id] }),
  })
  function onOpenChange(open: boolean) {
    if (!open && !save.isPending) close()
  }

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
              <div className='grid gap-2'>
                <label htmlFor='plan-type'>Jenis</label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger id='plan-type' className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='Utama'>Utama</SelectItem>
                    <SelectItem value='Tambahan'>Tambahan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
  const cache = useQueryClient()
  const [selection, setSelection] = useState<KipEditSelection>()
  const result = useQuery({
    queryKey: ['kip-rk', plan.user_id, 'activities', plan.id],
    queryFn: () => planActivities(plan.user_id, plan.id),
    staleTime: 0,
  })
  return (
    <>
      <p className='text-sm font-medium wrap-anywhere'>{plan.nama}</p>
      {result.isError ? (
        <div className='space-y-2'>
          <p role='alert'>Aktivitas tidak dapat dimuat.</p>
          <Button
            variant='outline'
            className='min-h-11'
            onClick={() => void result.refetch()}
          >
            Coba lagi
          </Button>
        </div>
      ) : !result.data ? (
        <p role='status'>Memuat aktivitas…</p>
      ) : result.data.length ? (
        <>
          <ul className='max-h-[42dvh] divide-y overflow-y-auto rounded-md border text-sm'>
            {result.data.map((item) => (
              <li key={item.id}>
                <Button
                  type='button'
                  variant='ghost'
                  aria-haspopup='dialog'
                  className='flex h-auto min-h-11 w-full cursor-pointer flex-col items-start gap-1 rounded-none p-3 text-start text-base wrap-anywhere whitespace-normal hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
                  onClick={(event) =>
                    setSelection({
                      activity: item,
                      trigger: event.currentTarget,
                    })
                  }
                >
                  <span className='text-sm text-muted-foreground'>
                    {item.date}
                  </span>
                  <span className='font-medium'>{item.description}</span>
                </Button>
              </li>
            ))}
          </ul>
          <p className='text-sm text-muted-foreground'>
            Pilih aktivitas untuk mengeditnya, termasuk mengganti atau melepas
            RK.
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
      <KipActivityEdit
        selection={selection}
        close={() => setSelection(undefined)}
        onSaved={() =>
          void cache.invalidateQueries({ queryKey: ['kip-rk', plan.user_id] })
        }
      />
    </>
  )
}
