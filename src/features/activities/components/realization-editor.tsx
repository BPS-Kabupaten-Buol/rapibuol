import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { updateActivity } from '../api/activities'
import type { Activity } from '../data/schema'
import {
  createRealizationSaver,
  parseRealization,
} from '../lib/save-realization'
import { isMissingColumn, missingColumnHint } from '../lib/schema-column-error'
import { ActivityProgress } from './activity-progress'
import { AutosaveStatus } from './autosave-status'
import { RealizationInput } from './realization-input'

export type RealizationEditorHandle = {
  flush: () => Promise<number>
  focus: () => void
}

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
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(String(activity.realization ?? 0))
  const [savedValue, setSavedValue] = useState(activity.realization ?? 0)
  const { mutateAsync, isPending, isError, isSuccess, reset } = useMutation({
    mutationFn: (realization: number) =>
      updateActivity(activity.id, {
        realization,
      }),
    onSuccess: (updated) => {
      const realization = updated.realization ?? 0
      setSavedValue(realization)
      onSaved(updated, realization)
      queryClient.setQueriesData<Activity[]>(
        { queryKey: ['activities'] },
        (list) =>
          list?.map((item) =>
            item.id === updated.id
              ? { ...item, realization, kip_revision: updated.kip_revision }
              : item
          )
      )
      queryClient.invalidateQueries({ queryKey: ['tasks_period'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_today'] })
      queryClient.invalidateQueries({ queryKey: ['member-activities-full'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      if (updated.parent_id != null)
        queryClient.invalidateQueries({
          queryKey: ['subtasks', updated.parent_id],
        })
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
  useImperativeHandle(
    ref,
    () => ({
      flush: () => flush(draft),
      focus: () => inputRef.current?.focus(),
    }),
    [draft, flush]
  )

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
  const statusId = `realization-status-${activity.id}`
  const error =
    value === null
      ? 'Masukkan angka 0 atau lebih.'
      : isError
        ? 'Gagal menyimpan realisasi.'
        : undefined
  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1'>
        <Label htmlFor={`realization-${activity.id}`}>Realisasi</Label>
        {activity.volume != null && activity.volume > 0 && (
          <span className='text-xs text-muted-foreground tabular-nums'>
            Target {activity.volume.toLocaleString('id-ID')}
            {unitName ? ` ${unitName}` : ''}
          </span>
        )}
      </div>
      <RealizationInput
        ref={inputRef}
        id={`realization-${activity.id}`}
        aria-label={unitName ? `Realisasi (${unitName})` : undefined}
        unitName={unitName}
        value={draft}
        onValueChange={(next) => {
          setDraft(next)
          if (isError) reset()
        }}
        aria-invalid={value === null}
        aria-describedby={statusId}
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
        variant='detail'
      />
      <AutosaveStatus
        id={statusId}
        pending={isPending}
        dirty={value !== savedValue}
        saved={isSuccess}
        error={error}
      />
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
