import { useIsMutating } from '@tanstack/react-query'
import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { type Activity } from '../data/schema'
import { useActivities } from './activities-provider'

type ActivityDoneToggleProps = {
  activity: Activity
  className?: string
  disabled?: boolean
  largeTarget?: boolean
}

/** Checkbox bulat untuk menandai aktivitas selesai/belum selesai. */
export function ActivityDoneToggle({
  activity,
  className,
  disabled = false,
  largeTarget = false,
}: ActivityDoneToggleProps) {
  const { toggleDone } = useActivities()
  const saving =
    useIsMutating({
      mutationKey: ['activity-status'],
      predicate: (mutation) =>
        (mutation.state.variables as Activity | undefined)?.id === activity.id,
    }) > 0

  const label = activity.is_done ? 'Tandai belum selesai' : 'Tandai selesai'

  return (
    <button
      type='button'
      role='checkbox'
      aria-checked={activity.is_done}
      aria-label={largeTarget ? `${label}: ${activity.description}` : label}
      title={label}
      aria-busy={saving}
      disabled={disabled || saving}
      onClick={(event) => {
        event.stopPropagation()

        if (!activity.is_done) {
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // Centang bergoyang sebagai isyarat aktivitas selesai.
            event.currentTarget.animate(
              [
                { transform: 'rotate(0deg) scale(1)' },
                { transform: 'rotate(-12deg) scale(1.15)' },
                { transform: 'rotate(10deg) scale(1.15)' },
                { transform: 'rotate(-6deg) scale(1.1)' },
                { transform: 'rotate(0deg) scale(1)' },
              ],
              { duration: 320, easing: 'ease-in-out' }
            )
          }
        }

        toggleDone(activity)
      }}
      className={cn(
        'group flex shrink-0 items-center justify-center rounded-full disabled:opacity-60',
        'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
        largeTarget ? 'size-11' : 'size-5',
        className
      )}
    >
      <span
        className={cn(
          'flex size-5 items-center justify-center rounded-full border-2 transition-colors',
          saving && 'border-muted-foreground/50 text-muted-foreground',
          !saving &&
            (activity.is_done
              ? 'border-emerald-600 bg-emerald-600 text-white group-enabled:group-hover:border-emerald-700 group-enabled:group-hover:bg-emerald-700'
              : 'border-muted-foreground/55 group-enabled:group-hover:border-muted-foreground group-enabled:group-hover:bg-muted')
        )}
      >
        {saving && (
          <Loader2 className='size-3 animate-spin' aria-hidden='true' />
        )}
        {!saving && activity.is_done && (
          <Check className='size-3' strokeWidth={3} aria-hidden='true' />
        )}
      </span>
    </button>
  )
}
