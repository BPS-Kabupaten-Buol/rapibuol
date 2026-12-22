import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/handle-server-error'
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
import { assignPlan, usePlans } from '../api/rencana'
import { eligiblePlans, type SavedPlan } from '../lib/rencana'

export function AssignRK({
  activities,
  close,
  onSaved,
}: {
  activities: Activity[]
  close: () => void
  onSaved: () => void
}) {
  const { user } = useAuth()
  const plans = usePlans(true)
  const cache = useQueryClient()
  const [planId, setPlanId] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const owned = user && activities.every((a) => a.user_id === user.id)
  const options =
    owned && plans.data ? eligiblePlans(activities, plans.data, user.id) : []
  const plan = options.find((p) => p.id === planId)
  const names = new Map(plans.data?.map((p) => [p.id, p.nama]))
  const unchanged = plan
    ? activities.filter((a) => a.kip_rk_id === plan.id).length
    : 0
  const replace = plan
    ? activities.filter((a) => a.kip_rk_id && a.kip_rk_id !== plan.id).length
    : 0
  const changes = activities.length - unchanged
  const save = useMutation({
    mutationFn: (target: SavedPlan) => assignPlan(activities, target),
    onSuccess: (count) => {
      toast.success(`RK ditetapkan untuk ${count} aktivitas.`)
      onSaved()
      close()
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ['activities'] }),
  })
  const busy = save.isPending || plans.isFetching
  if (!owned) return null

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) close()
      }}
    >
      <DialogContent
        className='max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl'
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle>Tetapkan RK KiPApp</DialogTitle>
          <DialogDescription>
            {activities.length} aktivitas dipilih. Hanya RK yang mencakup semua
            tanggal yang ditampilkan. Capaian dan progres tidak berubah.
          </DialogDescription>
        </DialogHeader>
        {plans.isError ? (
          <p role='alert'>
            RK gagal dimuat. Periksa koneksi dan buka kembali dialog ini.
          </p>
        ) : plans.isLoading ? (
          <p role='status'>Memuat RK…</p>
        ) : !options.length ? (
          <p role='alert' className='text-sm'>
            Tidak ada RK yang sesuai. Pilih aktivitas dalam satu periode atau
            impor RK melalui Aktivitas → RK KiPApp.
          </p>
        ) : (
          <label className='grid min-w-0 gap-2 text-sm font-medium'>
            Rencana Kinerja
            <select
              className='w-full min-w-0 rounded-md border bg-background p-2'
              disabled={busy}
              value={planId}
              onChange={(event) => {
                setPlanId(event.target.value)
                setConfirmed(false)
                save.reset()
              }}
            >
              <option value=''>Pilih RK</option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama} (#{p.kip_rk_id}) · {p.periode} · {p.tahun}
                </option>
              ))}
            </select>
          </label>
        )}
        {plan && (
          <div className='space-y-1 text-sm wrap-anywhere' role='status'>
            <strong>
              {plan.nama} (#{plan.kip_rk_id})
            </strong>
            <p>
              {plan.periode} · {plan.tahun}
            </p>
            <p>
              {changes - replace} baru · {replace} ganti RK · {unchanged} sudah
              sesuai
            </p>
          </div>
        )}
        <ul className='max-h-[32dvh] divide-y overflow-y-auto rounded-md border text-sm'>
          {activities.map((a) => (
            <li key={a.id} className='space-y-1 p-3 wrap-anywhere'>
              <p className='text-xs text-muted-foreground'>
                {a.date}
                {a.end_date && ` – ${a.end_date}`} ·{' '}
                {!a.kip_rk_id
                  ? 'Belum ada RK'
                  : a.kip_rk_id === plan?.id
                    ? 'Sudah sesuai'
                    : `RK saat ini: ${names.get(a.kip_rk_id) ?? 'Tidak tersedia'}`}
              </p>
              <p>{a.description}</p>
            </li>
          ))}
        </ul>
        {replace > 0 && (
          <label className='flex items-center gap-2 text-sm'>
            <input
              type='checkbox'
              className='size-4 shrink-0 accent-primary'
              disabled={busy}
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Ganti RK lama pada {replace} aktivitas
          </label>
        )}
        {save.error && (
          <p role='alert' className='text-sm text-destructive'>
            {getErrorMessage(save.error)}
          </p>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={close} disabled={save.isPending}>
            Batal
          </Button>
          <Button
            disabled={
              !plan ||
              plans.isError ||
              busy ||
              !changes ||
              (replace > 0 && !confirmed)
            }
            onClick={() => plan && save.mutate(plan)}
          >
            {save.isPending
              ? 'Menyimpan…'
              : plan
                ? `Terapkan ke ${changes} aktivitas`
                : 'Terapkan RK'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
