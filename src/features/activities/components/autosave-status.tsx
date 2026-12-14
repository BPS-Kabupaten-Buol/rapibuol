import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function AutosaveStatus({
  id,
  pending,
  dirty,
  saved,
  error,
}: {
  id: string
  pending: boolean
  dirty: boolean
  saved: boolean
  error?: string
}) {
  return (
    <span
      id={id}
      role={error ? 'alert' : 'status'}
      className={cn(
        'inline-flex items-center gap-1 text-xs',
        error ? 'text-destructive' : 'text-muted-foreground'
      )}
    >
      {pending && !error && (
        <Loader2
          aria-hidden='true'
          className='size-3 shrink-0 motion-safe:animate-spin'
        />
      )}
      {!pending && !dirty && saved && !error && (
        <Check aria-hidden='true' className='size-3 shrink-0 text-primary' />
      )}
      {error ??
        (pending
          ? 'Menyimpan…'
          : dirty
            ? 'Menunggu simpan…'
            : saved
              ? 'Tersimpan'
              : 'Simpan otomatis')}
    </span>
  )
}
