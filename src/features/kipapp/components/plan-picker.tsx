import { useState, type ComponentProps } from 'react'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { filterPlans, groupPlans, type SavedPlan } from '../lib/rencana'

type Props = Omit<ComponentProps<'button'>, 'value' | 'onChange'> & {
  plans: SavedPlan[]
  value: string
  onChange: (id: string) => void
  optional?: boolean
  emptyLabel?: string
}

export function PlanPicker({
  plans,
  value,
  onChange,
  optional,
  emptyLabel,
  ...trigger
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const current = plans.find((p) => p.id === value)
  const results = open ? filterPlans(plans, '', query) : []
  function select(id: string) {
    onChange(id)
    setOpen(false)
    setQuery('')
  }
  return (
    <Popover
      modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setQuery('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          {...trigger}
          type='button'
          variant='outline'
          role='combobox'
          aria-expanded={open}
          className='h-auto min-h-11 w-full min-w-0 justify-between gap-2 py-2 text-start text-base font-normal whitespace-normal'
        >
          {current ? (
            <span className='min-w-0 wrap-anywhere'>
              {current.nama}
              <span className='mt-1 block text-sm text-muted-foreground'>
                #{current.kip_rk_id} · {current.jenis} · {current.jumlah_iki}{' '}
                IKI
              </span>
            </span>
          ) : (
            <span className='flex items-center gap-2 text-muted-foreground'>
              <Search />
              {value
                ? 'RK di luar periode'
                : (emptyLabel ?? 'Cari atau pilih RK')}
            </span>
          )}
          <ChevronsUpDown className='text-muted-foreground' />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        collisionPadding={12}
        aria-label='Pilih Rencana Kinerja'
        className='w-(--radix-popover-trigger-width) max-w-[calc(100vw-24px)] overflow-hidden rounded-xl p-0 shadow-lg'
      >
        <Command
          shouldFilter={false}
          label='Rencana Kinerja'
          className='h-auto max-h-(--radix-popover-content-available-height) [&_[data-slot=command-input-wrapper]]:h-11 [&_[data-slot=command-input-wrapper]]:shrink-0'
        >
          <CommandInput
            placeholder='Cari nama atau ID RK…'
            value={query}
            onValueChange={setQuery}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                event.stopPropagation()
              }
            }}
          />
          <CommandList className='max-h-[min(46dvh,24rem)] overscroll-contain'>
            <CommandEmpty>Tidak ada RK yang cocok.</CommandEmpty>
            {[...groupPlans(results)].map(([period, items]) => (
              <CommandGroup
                key={period}
                heading={`${period} · ${items.length} RK`}
              >
                {items.map((p) => (
                  <CommandItem
                    key={p.id}
                    value={p.id}
                    onSelect={() => select(p.id)}
                    className='min-h-11 cursor-pointer items-start gap-2 px-3 py-2.5 text-base'
                  >
                    <span className='min-w-0 flex-1 leading-snug wrap-anywhere'>
                      {p.nama}
                      <span className='mt-1 block text-sm text-muted-foreground'>
                        #{p.kip_rk_id} · {p.jenis} · {p.jumlah_iki} IKI
                      </span>
                    </span>
                    {value === p.id && (
                      <Check className='text-primary' aria-label='Terpilih' />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
          {optional && value && (
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='justify-start rounded-none border-t text-muted-foreground'
              onClick={() => select('')}
            >
              <X />
              {emptyLabel ?? 'Tanpa RK'}
            </Button>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
