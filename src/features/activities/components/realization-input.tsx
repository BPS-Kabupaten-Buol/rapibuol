import type { ComponentProps } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { parseRealization, stepRealization } from '../lib/save-realization'

export function RealizationInput({
  value,
  onValueChange,
  className,
  disabled,
  unitName,
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: number | string
  onValueChange: (value: string) => void
  unitName?: string | null
}) {
  const input = (
    <Input
      {...props}
      type='number'
      min={0}
      step='any'
      value={value}
      disabled={disabled}
      className={cn(
        'min-h-11 min-w-0 flex-1 text-center tabular-nums',
        unitName &&
          'min-h-10 border-0 px-1 shadow-none focus-visible:ring-0 dark:bg-transparent',
        className
      )}
      onChange={(event) => onValueChange(event.target.value)}
    />
  )

  return (
    <div className='flex min-w-0 items-center gap-2'>
      <Button
        type='button'
        variant='outline'
        className='size-11 shrink-0'
        disabled={disabled || (parseRealization(String(value)) ?? 0) <= 0}
        aria-label='Kurangi realisasi satu'
        onClick={() =>
          onValueChange(String(stepRealization(String(value), -1)))
        }
      >
        <Minus aria-hidden='true' />
      </Button>
      {unitName ? (
        <div
          className={cn(
            'flex min-h-11 min-w-0 flex-1 items-center rounded-md border border-input shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30',
            props['aria-invalid'] &&
              'border-destructive focus-within:border-destructive focus-within:ring-destructive/20'
          )}
        >
          {input}
          <span
            aria-hidden='true'
            title={unitName}
            className='me-2 max-w-[40%] truncate text-xs text-muted-foreground'
          >
            {unitName}
          </span>
        </div>
      ) : (
        input
      )}
      <Button
        type='button'
        variant='outline'
        className='size-11 shrink-0'
        disabled={disabled}
        aria-label='Tambah realisasi satu'
        onClick={() => onValueChange(String(stepRealization(String(value), 1)))}
      >
        <Plus aria-hidden='true' />
      </Button>
    </div>
  )
}
