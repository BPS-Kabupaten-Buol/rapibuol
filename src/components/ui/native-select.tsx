import type { ComponentProps } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

function NativeSelect({
  className,
  ...props
}: Omit<ComponentProps<'select'>, 'size'>) {
  return (
    <div
      data-slot='native-select-wrapper'
      className='relative min-w-0 has-[select:disabled]:opacity-50'
    >
      <select
        data-slot='native-select'
        className={cn(
          'min-h-11 w-full min-w-0 appearance-none rounded-md border border-input bg-background py-2 ps-3 pe-9 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed aria-invalid:border-destructive dark:bg-input/30',
          className
        )}
        {...props}
      />
      <ChevronDownIcon
        aria-hidden='true'
        className='pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
      />
    </div>
  )
}

export { NativeSelect }
