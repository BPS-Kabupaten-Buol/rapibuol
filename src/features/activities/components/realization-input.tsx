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
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: number | string
  onValueChange: (value: string) => void
}) {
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
      <Input
        {...props}
        type='number'
        min={0}
        step='any'
        value={value}
        disabled={disabled}
        className={cn(
          'min-h-11 min-w-0 flex-1 text-center tabular-nums',
          className
        )}
        onChange={(event) => onValueChange(event.target.value)}
      />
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
