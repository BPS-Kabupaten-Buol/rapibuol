import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  CalendarDays,
  ListTodo,
  Pencil,
  Search as SearchIcon,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/handle-server-error'
import { useAuth } from '@/context/auth-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfigDrawer } from '@/components/config-drawer'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { NotificationBell } from '@/components/notification-bell'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { deletePlans, usePlans } from './api/rencana'
import { ImportRK } from './components/import-rk'
import { PlanDialog, type PlanAction } from './components/plan-dialog'
import {
  filterPlans,
  groupPlans,
  orderedPeriods,
  periodLabel,
  removablePlans,
  resolvePeriod,
  type ManagedPlan,
} from './lib/rencana'

export function PlanManager() {
  const { user } = useAuth()
  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <NotificationBell />
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>
      {user && <PlanList key={user.id} />}
    </>
  )
}

function PlanList() {
  const plans = usePlans(true, true)
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState<string>()
  const [usage, setUsage] = useState('all')
  const [action, setAction] = useState<PlanAction>()
  const [selected, setSelected] = useState(new Set<string>())
  const [pending, setPending] = useState<ManagedPlan[]>([])
  const cache = useQueryClient()
  const all = plans.data ?? []
  const periods = orderedPeriods(all)
  const activePeriod = resolvePeriod(periods, period)
  const matches = filterPlans(
    all,
    activePeriod === 'all' ? '' : activePeriod,
    query
  )
  const unused = removablePlans(matches)
  const used = matches.filter((p) => (p.activities?.[0]?.count ?? 0) > 0)
  const rows = usage === 'all' ? matches : usage === 'used' ? used : unused
  const selectable = usage === 'used' ? [] : unused
  const chosen = selectable.filter((p) => selected.has(p.id))
  const clear = () => setSelected(new Set())
  const remove = useMutation({
    mutationFn: deletePlans,
    onSuccess: (_, removed) => {
      toast.success(`${removed.length} RK dihapus dari RapiBuol.`)
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: async (_, __, removed) => {
      await cache.invalidateQueries({
        queryKey: ['kip-rk', removed[0].user_id],
      })
      clear()
      setPending([])
    },
  })

  return (
    <Main className='flex min-w-0 flex-1 flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>
            Rencana Kinerja KiPApp
          </h2>
          <p className='mt-1 text-sm text-muted-foreground'>
            Kelola RK per periode dan lihat aktivitas yang terhubung.
          </p>
        </div>
        <ImportRK compact={false} />
      </div>
      {plans.isError ? (
        <div role='alert' className='space-y-2'>
          <p>RK gagal dimuat. Periksa koneksi dan migrasi KiPApp.</p>
          <Button variant='outline' onClick={() => void plans.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : plans.isLoading ? (
        <p role='status'>Memuat RK…</p>
      ) : !all.length ? (
        <p className='rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground'>
          Belum ada RK. Klik Impor RK untuk memilih CSV atau JSON dari KiPApp.
        </p>
      ) : (
        <Card className='gap-0 py-0'>
          <div className='flex flex-col gap-3 p-4'>
            <div className='flex flex-col gap-2 sm:flex-row'>
              <div className='relative min-w-0 flex-1'>
                <SearchIcon
                  className='pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
                  aria-hidden
                />
                <Input
                  type='search'
                  className='min-h-11 bg-background ps-9 md:text-base'
                  aria-label='Cari nama atau ID RK'
                  placeholder='Cari nama atau ID RK…'
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    clear()
                  }}
                />
              </div>
              <Select
                value={activePeriod}
                onValueChange={(v) => {
                  setPeriod(v)
                  clear()
                }}
              >
                <SelectTrigger
                  aria-label='Periode SKP'
                  className='min-h-11 w-full min-w-0 bg-background text-start text-base whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none sm:w-auto sm:max-w-1/2'
                >
                  <CalendarDays className='size-4 text-muted-foreground' />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className='max-w-[calc(100vw-2rem)]'>
                  <SelectItem value='all' className='min-h-11 text-base'>
                    Semua periode
                  </SelectItem>
                  {periods.map((label) => (
                    <SelectItem
                      className='min-h-11 text-base whitespace-normal'
                      key={label}
                      value={label}
                    >
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Tabs
              value={usage}
              onValueChange={(v) => {
                setUsage(v)
                clear()
              }}
            >
              <TabsList
                aria-label='Penggunaan RK'
                className='h-auto w-full flex-wrap sm:w-fit'
              >
                {(
                  [
                    ['all', 'Semua', matches.length],
                    ['used', 'Terpakai', used.length],
                    ['unused', 'Belum dipakai', unused.length],
                  ] as const
                ).map(([key, text, n]) => (
                  <TabsTrigger
                    key={key}
                    value={key}
                    className='h-auto min-h-11 gap-1 px-2 text-sm'
                  >
                    {text}
                    <span className='text-muted-foreground tabular-nums'>
                      {n}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          {!rows.length ? (
            <div className='border-t py-10 text-center text-sm'>
              <p>Tidak ada RK yang cocok.</p>
              <Button
                variant='link'
                onClick={() => {
                  setQuery('')
                  setPeriod('all')
                  setUsage('all')
                  clear()
                }}
              >
                Hapus filter
              </Button>
            </div>
          ) : (
            <>
              <div className='sticky top-16 z-10 flex min-h-13 flex-wrap items-center justify-between gap-2 border-y bg-card px-4 py-2 text-sm'>
                {selectable.length ? (
                  <label className='flex cursor-pointer items-center gap-3'>
                    <Checkbox
                      aria-label='Pilih semua RK yang belum dipakai'
                      checked={
                        !chosen.length
                          ? false
                          : chosen.length === selectable.length
                            ? true
                            : 'indeterminate'
                      }
                      onCheckedChange={(checked) =>
                        setSelected(
                          new Set(checked ? selectable.map((p) => p.id) : [])
                        )
                      }
                    />
                    {chosen.length
                      ? `${chosen.length} RK dipilih`
                      : `Pilih semua yang belum dipakai (${selectable.length})`}
                  </label>
                ) : (
                  <span className='text-muted-foreground'>
                    RK yang terhubung ke aktivitas tidak dapat dihapus.
                  </span>
                )}
                {chosen.length > 0 && (
                  <div className='flex items-center gap-2'>
                    <Button variant='ghost' size='sm' onClick={clear}>
                      Batal
                    </Button>
                    <Button
                      size='sm'
                      variant='destructive'
                      onClick={() => setPending(chosen)}
                    >
                      <Trash2 /> Hapus terpilih
                    </Button>
                  </div>
                )}
              </div>
              {[...groupPlans(rows)].map(([label, group]) => (
                <section key={label}>
                  <h3 className='flex items-center justify-between gap-2 bg-muted/60 px-4 py-2.5 text-xs font-semibold text-muted-foreground'>
                    <span>{label}</span>
                    <span className='shrink-0 tabular-nums'>
                      {group.length} RK
                    </span>
                  </h3>
                  <ul className='divide-y'>
                    {group.map((plan) => {
                      const count = plan.activities?.[0]?.count
                      const checked = count === 0 && selected.has(plan.id)
                      const id = `RK #${plan.kip_rk_id}`
                      return (
                        <li
                          key={plan.id}
                          className='flex items-start gap-3 px-4 py-4 last:rounded-b-xl hover:bg-muted/40 data-[checked=true]:bg-primary/5'
                          data-checked={checked}
                        >
                          <Checkbox
                            className='mt-0.5'
                            aria-label={`Pilih ${id}`}
                            disabled={count !== 0}
                            checked={checked}
                            onCheckedChange={(on) => {
                              const next = new Set(selected)
                              if (on) next.add(plan.id)
                              else next.delete(plan.id)
                              setSelected(next)
                            }}
                          />
                          <div className='flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center lg:gap-5'>
                            <div className='min-w-0 flex-1 space-y-2'>
                              <p className='text-base leading-relaxed font-medium wrap-anywhere'>
                                {plan.nama}
                              </p>
                              <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
                                <Badge
                                  variant={
                                    plan.jenis === 'Utama'
                                      ? 'secondary'
                                      : 'outline'
                                  }
                                  className={
                                    plan.jenis === 'Utama'
                                      ? 'bg-primary/10 text-primary'
                                      : ''
                                  }
                                >
                                  {plan.jenis}
                                </Badge>
                                <span className='tabular-nums'>
                                  #{plan.kip_rk_id}
                                </span>{' '}
                                · <span>{plan.jumlah_iki} IKI</span>
                              </div>
                            </div>
                            <div className='flex flex-wrap items-center gap-2'>
                              <Button
                                variant='ghost'
                                size='sm'
                                className='mr-auto min-h-11 px-2 text-primary'
                                aria-label={`${count ?? 0} aktivitas untuk ${id}`}
                                onClick={() =>
                                  setAction({ kind: 'links', plan })
                                }
                              >
                                <ListTodo />
                                {count ?? 0} aktivitas
                              </Button>
                              <Button
                                size='icon'
                                variant='ghost'
                                className='size-11 text-muted-foreground'
                                title='Edit RK'
                                aria-label={`Edit ${id}`}
                                onClick={() =>
                                  setAction({ kind: 'edit', plan })
                                }
                              >
                                <Pencil />
                              </Button>
                              <Button
                                size='icon'
                                variant='ghost'
                                className='size-11 text-muted-foreground hover:text-destructive'
                                aria-label={`Hapus ${id}`}
                                title={
                                  count
                                    ? 'Pindahkan aktivitas terkait sebelum menghapus RK'
                                    : 'Hapus RK'
                                }
                                disabled={count !== 0}
                                onClick={() => setPending([plan])}
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </>
          )}
        </Card>
      )}
      {action && (
        <PlanDialog action={action} close={() => setAction(undefined)} />
      )}
      {pending.length > 0 && (
        <ConfirmDialog
          open
          destructive
          className='max-h-[90dvh] grid-cols-1 overflow-y-auto'
          title={`Hapus ${pending.length} RK dari RapiBuol?`}
          desc='Data di KiPApp tidak berubah. RK dapat diimpor kembali.'
          cancelBtnText='Batal'
          confirmText={
            remove.isPending ? 'Menghapus…' : `Hapus ${pending.length} RK`
          }
          onOpenChange={(open) => {
            if (!open && !remove.isPending) setPending([])
          }}
          isLoading={remove.isPending}
          handleConfirm={() => remove.mutate(pending)}
        >
          <ul className='max-h-[42dvh] divide-y overflow-y-auto rounded-md border text-sm'>
            {pending.map((p) => (
              <li key={p.id} className='space-y-1 p-3 wrap-anywhere'>
                <p>{p.nama}</p>
                <p className='text-xs text-muted-foreground'>
                  #{p.kip_rk_id} · {periodLabel(p)}
                </p>
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
    </Main>
  )
}
