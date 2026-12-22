import { useState } from 'react'
import { ListTodo, Pencil, Search as SearchIcon, Trash2 } from 'lucide-react'
import { useAuth } from '@/context/auth-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { NotificationBell } from '@/components/notification-bell'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { usePlans } from './api/rencana'
import { ImportRK } from './components/import-rk'
import { PlanDialog, type PlanAction } from './components/plan-dialog'
import { filterPlans, periodLabel } from './lib/rencana'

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
  const [filter, setFilter] = useState('')
  const [action, setAction] = useState<PlanAction>()
  const all = plans.data ?? []
  const periods = new Set(all.map(periodLabel))
  const period = periods.has(filter) ? filter : ''
  const rows = filterPlans(all, period, query)
  return (
    <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>
            Rencana Kinerja KiPApp
          </h2>
          <p className='text-muted-foreground'>
            Kelola RK dan periksa aktivitas yang terhubung di RapiBuol.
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
        <>
          <div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
            <div className='relative flex-1'>
              <SearchIcon
                className='absolute top-2.5 left-3 size-4 text-muted-foreground'
                aria-hidden
              />
              <Input
                type='search'
                className='pl-9'
                aria-label='Cari nama atau ID RK'
                placeholder='Cari nama atau ID RK'
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label='Periode SKP'
              className='h-9 max-w-full rounded-md border bg-background px-2 text-sm sm:max-w-1/2'
              value={period}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value=''>Semua periode</option>
              {[...periods].map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
            <span role='status' className='text-sm text-muted-foreground'>
              {rows.length} dari {all.length} RK
            </span>
          </div>
          {!rows.length ? (
            <div className='text-center text-sm'>
              <p>Tidak ada RK yang cocok.</p>
              <Button
                variant='link'
                onClick={() => {
                  setQuery('')
                  setFilter('')
                }}
              >
                Hapus filter
              </Button>
            </div>
          ) : (
            <ul className='divide-y rounded-lg border'>
              {rows.map((plan) => {
                const count = plan.activities?.[0]?.count ?? 0
                const label = `RK #${plan.kip_rk_id}`
                return (
                  <li
                    key={plan.id}
                    className='flex flex-col gap-3 p-4 lg:flex-row lg:items-center'
                  >
                    <div className='min-w-0 flex-1 space-y-1.5 wrap-anywhere'>
                      <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                        <Badge
                          variant={
                            plan.jenis === 'Utama' ? 'secondary' : 'outline'
                          }
                        >
                          {plan.jenis}
                        </Badge>
                        <span>#{plan.kip_rk_id}</span>
                        <span>·</span>
                        <span>{plan.jumlah_iki} IKI</span>
                      </div>
                      <p className='text-sm font-medium'>{plan.nama}</p>
                      <p className='text-xs text-muted-foreground'>
                        {periodLabel(plan)}
                      </p>
                    </div>
                    <div className='flex items-center gap-1'>
                      <Button
                        size='sm'
                        variant='ghost'
                        className='mr-auto text-primary'
                        onClick={() => setAction({ kind: 'links', plan })}
                        aria-label={`${count} aktivitas untuk ${label}`}
                      >
                        <ListTodo />
                        {count} aktivitas
                      </Button>
                      <Button
                        size='sm'
                        variant='outline'
                        aria-label={`Edit ${label}`}
                        onClick={() => setAction({ kind: 'edit', plan })}
                      >
                        <Pencil />
                        Edit
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='size-8 text-destructive'
                        aria-label={`Hapus ${label}`}
                        title={
                          count
                            ? 'Pindahkan aktivitas terkait sebelum menghapus RK'
                            : 'Hapus RK'
                        }
                        disabled={count > 0}
                        onClick={() => setAction({ kind: 'delete', plan })}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      {action && (
        <PlanDialog action={action} close={() => setAction(undefined)} />
      )}
    </Main>
  )
}
