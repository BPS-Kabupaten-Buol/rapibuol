import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useState,
  type Ref,
} from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { updateActivity } from '../api/activities'
import type { Activity } from '../data/schema'
import { hasReachedActivityTarget } from '../lib/activity-achievement'
import {
  createRealizationSaver,
  parseRealization,
} from '../lib/save-realization'
import { isMissingColumn, missingColumnHint } from '../lib/schema-column-error'
import { ActivityProgress } from './activity-progress'
import { RealizationInput } from './realization-input'

export type RealizationEditorHandle = { flush: () => Promise<number> }

export function RealizationEditor({
  activity,
  unitName,
  onSaved,
  ref,
}: {
  activity: Activity
  unitName: string | null
  onSaved: (activity: Activity, realization: number) => void
  ref?: Ref<RealizationEditorHandle>
}) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(String(activity.realization ?? 0))
  const { mutateAsync, isPending, isError, reset } = useMutation({
    mutationFn: (realization: number) =>
      updateActivity(activity.id, {
        realization,
        ...(hasReachedActivityTarget(activity.volume, realization)
          ? { is_done: true }
          : {}),
      }),
    onSuccess: (updated) => {
      const realization = updated.realization ?? 0
      onSaved(updated, realization)
      queryClient.setQueriesData<Activity[]>(
        { queryKey: ['activities'] },
        (list) =>
          list?.map((item) =>
            item.id === updated.id
              ? { ...item, realization, is_done: updated.is_done }
              : item
          )
      )
      queryClient.invalidateQueries({ queryKey: ['tasks_period'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_today'] })
      queryClient.invalidateQueries({ queryKey: ['member-activities-full'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (error) =>
      toast.error(
        isMissingColumn(error, 'realization')
          ? missingColumnHint(
              'realization',
              'docs/migrations/2026-11-16-activity-realization.sql'
            )
          : 'Gagal menyimpan realisasi. Coba lagi.'
      ),
  })
  const [save] = useState(() =>
    createRealizationSaver(activity.realization ?? 0, mutateAsync)
  )
  const flush = useCallback(
    (value: string) => {
      const next = parseRealization(value)
      if (next === null)
        return Promise.reject(
          new Error('Realisasi harus berupa angka 0 atau lebih')
        )
      return save(next).then(() => next)
    },
    [save]
  )
  useImperativeHandle(ref, () => ({ flush: () => flush(draft) }), [
    draft,
    flush,
  ])

  const flushOnClose = useEffectEvent(() => {
    void flush(draft).catch(() => undefined)
  })
  useEffect(() => () => flushOnClose(), [])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void flush(draft).catch(() => undefined)
    }, 800)
    return () => window.clearTimeout(timer)
  }, [draft, flush])

  const value = parseRealization(draft)
  return (
    <div className='space-y-3'>
      <Label htmlFor={`realization-${activity.id}`}>Realisasi</Label>
      <RealizationInput
        id={`realization-${activity.id}`}
        value={draft}
        onValueChange={(next) => {
          setDraft(next)
          if (isError) reset()
        }}
        aria-invalid={value === null}
        aria-describedby={
          value === null || isPending || isError
            ? `realization-status-${activity.id}`
            : undefined
        }
        onBlur={() => {
          void flush(draft).catch(() => undefined)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void flush(draft).catch(() => undefined)
          }
          if (event.key === 'Escape') void flush(draft).catch(() => undefined)
        }}
      />
      <ActivityProgress
        target={activity.volume}
        realization={value ?? activity.realization ?? 0}
        unitName={unitName}
      />
      {(value === null || isPending || isError) && (
        <p
          id={`realization-status-${activity.id}`}
          role={value === null || isError ? 'alert' : 'status'}
          className='text-xs text-muted-foreground'
        >
          {value === null
            ? 'Masukkan angka 0 atau lebih.'
            : isPending
              ? 'Menyimpan realisasi…'
              : isError
                ? 'Gagal menyimpan realisasi.'
                : null}
        </p>
      )}
      {isError && (
        <Button
          type='button'
          variant='outline'
          className='min-h-11'
          disabled={isPending}
          onClick={() => {
            void flush(draft).catch(() => undefined)
          }}
        >
          Coba simpan lagi
        </Button>
      )}
    </div>
  )
}
