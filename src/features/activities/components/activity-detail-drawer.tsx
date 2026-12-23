import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  type LucideIcon,
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  Copy,
  ExternalLink,
  MapPin,
  Package,
  Pencil,
  StickyNote,
  Target,
  NotebookText,
  Percent,
  LayoutGrid,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { BOARD_QUADRANTS } from '@/features/board/lib/group-activities-into-quadrants'
import { usePlans } from '@/features/kipapp/api/rencana'
import { periodLabel } from '@/features/kipapp/lib/rencana'
import { getTeams } from '@/features/teams/api/teams'
import { getUnits } from '@/features/units/api/units'
import { getSubtasks, updateActivity } from '../api/activities'
import { type Activity } from '../data/schema'
import { formatAchievement } from '../lib/activity-achievement'
import { formatActivitySchedule } from '../lib/activity-time'
import { getActivityCalendarUrl } from '../lib/google-calendar-link'
import { createActivityValueSaver } from '../lib/save-activity-value'
import { isMissingColumn, missingColumnHint } from '../lib/schema-column-error'
import { ActivityDoneToggle } from './activity-done-toggle'
import { AutosaveStatus } from './autosave-status'
import {
  RealizationEditor,
  type RealizationEditorHandle,
} from './realization-editor'
import { SubtaskList } from './subtask-list'

type ActivityDetailDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  activity: Activity | null
  onEdit: (activity: Activity) => void
  onDelete: (activity: Activity) => void
  onDuplicate: (activity: Activity) => void
  parentActivity: Activity | null
  onBackToParent: () => void
  onOpenSubtask: (activity: Activity) => void
  /** Dipanggil setelah catatan tersimpan, supaya salinan di drawer ikut segar. */
  onNotesSaved: (activity: Activity, notes: string | null) => void
  onRealizationSaved: (activity: Activity, realization: number) => void
}

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label?: string
  children: React.ReactNode
}) {
  return (
    <div className='flex gap-3'>
      <div className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted'>
        <Icon className='h-4 w-4 text-muted-foreground' />
      </div>
      <div className='min-w-0 flex-1 space-y-1'>
        {label && <p className='text-xs text-muted-foreground'>{label}</p>}
        <div className='text-sm break-words'>{children}</div>
      </div>
    </div>
  )
}

type NotesEditorHandle = {
  flush: () => Promise<string | null>
  focus: () => void
}

/** Editor catatan langsung di drawer detail, tersimpan otomatis. */
function NotesEditor({
  activity,
  onSaved,
  ref,
}: {
  activity: Activity
  onSaved: (activity: Activity, notes: string | null) => void
  ref: Ref<NotesEditorHandle>
}) {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(activity.notes ?? '')
  const [savedNotes, setSavedNotes] = useState(activity.notes?.trim() ?? '')

  const { mutateAsync, isPending, isError, isSuccess, reset } = useMutation({
    mutationFn: (notes: string) =>
      updateActivity(activity.id, { notes: notes || null }),
    onSuccess: (updated) => {
      setSavedNotes(updated.notes ?? '')
      onSaved(updated, updated.notes ?? null)
      // Cukup tempel di cache: catatan tidak memengaruhi urutan atau rekap.
      for (const key of ['activities', 'tasks_period', 'subtasks']) {
        queryClient.setQueriesData<Activity[]>({ queryKey: [key] }, (list) =>
          list?.map((item) =>
            item.id === updated.id ? { ...item, notes: updated.notes } : item
          )
        )
      }
    },
    onError: (error) => {
      toast.error(
        isMissingColumn(error, 'notes')
          ? missingColumnHint(
              'notes',
              'docs/migrations/2026-11-12-activity-notes.sql'
            )
          : 'Gagal menyimpan catatan'
      )
    },
  })
  const [save] = useState(() =>
    createActivityValueSaver(savedNotes, mutateAsync)
  )

  const flush = useCallback(
    async (value: string) => {
      const next = value.trim()
      await save(next)
      return next || null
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

  // Jeda 800 ms setelah berhenti mengetik.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void flush(draft).catch(() => undefined)
    }, 800)
    return () => window.clearTimeout(timer)
  }, [draft, flush])

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center justify-between gap-x-2 gap-y-1'>
        <label
          htmlFor={`activity-notes-${activity.id}`}
          className='text-sm font-medium'
        >
          Catatan
        </label>
        <AutosaveStatus
          id={`activity-notes-status-${activity.id}`}
          pending={isPending}
          dirty={draft.trim() !== savedNotes}
          saved={isSuccess}
          error={isError ? 'Gagal menyimpan catatan.' : undefined}
        />
      </div>
      <Textarea
        ref={inputRef}
        id={`activity-notes-${activity.id}`}
        aria-describedby={`activity-notes-status-${activity.id}`}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value)
          if (isError) reset()
        }}
        onBlur={() => void flush(draft).catch(() => undefined)}
        placeholder='Tambah catatan...'
        className='min-h-[72px] resize-none text-sm'
      />

      {isError && (
        <Button
          type='button'
          variant='outline'
          className='min-h-11'
          onClick={() => void flush(draft).catch(() => undefined)}
        >
          Coba simpan lagi
        </Button>
      )}
    </div>
  )
}

export function ActivityDetailDrawer({
  open,
  onOpenChange,
  activity,
  onEdit,
  onDelete,
  onDuplicate,
  parentActivity,
  onBackToParent,
  onOpenSubtask,
  onNotesSaved,
  onRealizationSaved,
}: ActivityDetailDrawerProps) {
  const realizationRef = useRef<RealizationEditorHandle>(null)
  const notesRef = useRef<NotesEditorHandle>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const parentScroll = useRef<{ id: number; top: number } | null>(null)
  const [expandedParent, setExpandedParent] = useState<number | null>(null)
  const [leaving, setLeaving] = useState(false)
  const {
    data: subtasks = [],
    isLoading: subtasksLoading,
    isError: subtasksError,
    refetch: refetchSubtasks,
  } = useQuery({
    queryKey: ['subtasks', activity?.id],
    queryFn: () => getSubtasks(activity!.id),
    enabled: open && !!activity && !activity.parent_id,
  })
  const addingSubtask =
    useIsMutating({ mutationKey: ['save-subtask', activity?.id] }) > 0

  useLayoutEffect(() => {
    const previous = parentScroll.current
    if (previous && previous.id === activity?.id && !subtasksLoading) {
      if (bodyRef.current) bodyRef.current.scrollTop = previous.top
      parentScroll.current = null
    }
  }, [activity?.id, subtasksLoading])
  const { data: teams = [] } = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: getTeams,
    enabled: open,
  })

  const { data: units = [] } = useQuery({
    queryKey: ['units'],
    queryFn: getUnits,
    enabled: open,
  })

  const plans = usePlans(open && !!activity?.kip_rk_id)
  const plan = activity?.kip_rk_id
    ? plans.data?.find((p) => p.id === activity.kip_rk_id)
    : undefined
  const quadrant =
    activity?.quadrant &&
    BOARD_QUADRANTS.find((q) => q.id === activity.quadrant)
  const unitName =
    units.find((unit) => unit.id === activity?.unit)?.name ?? null
  const teamName =
    teams.find((team) => team.id === activity?.assignor)?.name ?? null
  const calendarUrl = activity
    ? getActivityCalendarUrl(activity, { unitName, teamName })
    : null

  async function saveBeforeLeaving(next: (updated: Activity) => void) {
    if (!activity || leaving) return
    setLeaving(true)
    try {
      const [notes, realization] = await Promise.allSettled([
        notesRef.current?.flush(),
        realizationRef.current?.flush(),
      ])
      if (notes.status === 'rejected') {
        notesRef.current?.focus()
        return
      }
      if (realization.status === 'rejected') {
        realizationRef.current?.focus()
        return
      }
      next({
        ...activity,
        notes: notes.value === undefined ? activity.notes : notes.value,
        realization: realization.value ?? activity.realization,
      })
    } finally {
      setLeaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && activity) {
          void saveBeforeLeaving(() => onOpenChange(false))
        } else {
          onOpenChange(next)
        }
      }}
    >
      <SheetContent className='w-full gap-0 sm:max-w-md'>
        <SheetHeader className='gap-1 border-b px-4 py-3 text-start sm:px-6'>
          {parentActivity && (
            <Button
              type='button'
              variant='ghost'
              className='-ms-2 min-h-11 max-w-[calc(100%-2rem)] self-start px-2'
              disabled={leaving}
              onClick={() => void saveBeforeLeaving(onBackToParent)}
            >
              <ArrowLeft aria-hidden='true' />
              <span className='truncate'>Kembali ke aktivitas induk</span>
            </Button>
          )}
          <SheetDescription className='sr-only'>
            {activity?.parent_id ? 'Detail subtask' : 'Detail aktivitas'}
          </SheetDescription>
          <div className='-ms-2 flex items-start gap-2 pe-8'>
            {activity && (
              <ActivityDoneToggle
                activity={activity}
                largeTarget
                disabled={parentActivity?.is_done || addingSubtask || leaving}
              />
            )}
            <div className='min-w-0 space-y-1 py-2'>
              <SheetTitle className='wrap-anywhere'>
                {activity?.description ?? 'Detail Aktivitas'}
              </SheetTitle>
              {activity && (
                <p className='flex items-start gap-2 text-xs text-muted-foreground'>
                  <CalendarDays
                    className='size-4 shrink-0'
                    aria-hidden='true'
                  />
                  <span>{formatActivitySchedule(activity)}</span>
                </p>
              )}
              {parentActivity?.is_done && (
                <p className='text-xs text-muted-foreground'>
                  Buka kembali aktivitas induk untuk mengubah status.
                </p>
              )}
            </div>
          </div>
        </SheetHeader>

        {activity && (
          <div
            key={activity.id}
            ref={bodyRef}
            data-activity-scroll
            className='min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:space-y-6 sm:px-6'
          >
            {!activity.parent_id && (
              <SubtaskList
                key={activity.id}
                parent={activity}
                items={subtasks}
                loading={subtasksLoading}
                failed={subtasksError}
                expanded={expandedParent === activity.id}
                onExpandedChange={(expanded) =>
                  setExpandedParent(expanded ? activity.id : null)
                }
                onRetry={() => void refetchSubtasks()}
                onDelete={onDelete}
                onOpen={(subtask) => {
                  void saveBeforeLeaving(() => {
                    parentScroll.current = {
                      id: activity.id,
                      top: bodyRef.current?.scrollTop ?? 0,
                    }
                    onOpenSubtask(subtask)
                  })
                }}
              />
            )}

            <DetailRow icon={StickyNote}>
              <NotesEditor
                key={activity.id}
                ref={notesRef}
                activity={activity}
                onSaved={onNotesSaved}
              />
            </DetailRow>

            {activity.volume != null && (
              <DetailRow icon={Package}>
                <RealizationEditor
                  key={activity.id}
                  ref={realizationRef}
                  activity={activity}
                  unitName={unitName}
                  onSaved={onRealizationSaved}
                />
              </DetailRow>
            )}

            <div className='flex flex-wrap gap-2 border-t pt-3'>
              {calendarUrl && (
                <Button
                  variant='outline'
                  size='sm'
                  className='min-h-11 gap-1'
                  asChild
                >
                  <a
                    href={calendarUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                  >
                    <CalendarPlus className='h-4 w-4' />
                    Tambah ke Google Calendar
                  </a>
                </Button>
              )}

              <Button
                variant='outline'
                size='sm'
                className='min-h-11 gap-1'
                disabled={parentActivity?.is_done || leaving}
                onClick={() => void saveBeforeLeaving(onDuplicate)}
              >
                <Copy className='h-4 w-4' />
                Duplikat
              </Button>
            </div>
            {activity.kip_rk_id && (
              <DetailRow icon={Target} label='Rencana Kinerja'>
                {plan ? (
                  <>
                    <p className='font-medium wrap-anywhere'>{plan.nama}</p>
                    <p className='mt-1 text-xs text-muted-foreground'>
                      #{plan.kip_rk_id} · {periodLabel(plan)} · {plan.jenis} ·{' '}
                      {plan.jumlah_iki} IKI
                    </p>
                  </>
                ) : plans.isLoading ? (
                  'Memuat RK…'
                ) : (
                  'RK tidak tersedia'
                )}
              </DetailRow>
            )}
            {activity.kip_capaian?.trim() && (
              <DetailRow icon={NotebookText} label='Capaian SKP'>
                <p className='wrap-anywhere whitespace-pre-wrap'>
                  {activity.kip_capaian}
                </p>
              </DetailRow>
            )}
            {activity.kip_progres != null && (
              <DetailRow icon={Percent} label='Progres KiPApp'>
                {formatAchievement(activity.kip_progres)}
              </DetailRow>
            )}
            {quadrant && (
              <DetailRow icon={LayoutGrid} label='Kuadran Board'>
                {quadrant.title}
              </DetailRow>
            )}
            {activity.volume == null && unitName && (
              <DetailRow icon={Package} label='Satuan'>
                {unitName}
              </DetailRow>
            )}
            {teamName && (
              <DetailRow icon={Users} label='Tim'>
                {teamName}
              </DetailRow>
            )}
            {activity.link_bukti_dukung?.trim() && (
              <DetailRow icon={ExternalLink} label='Bukti dukung'>
                <a
                  href={activity.link_bukti_dukung}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='break-all text-blue-600 hover:underline dark:text-blue-400'
                >
                  {activity.link_bukti_dukung}
                </a>
              </DetailRow>
            )}
            {activity.coordinates?.trim() && (
              <DetailRow icon={MapPin} label='Koordinat'>
                <a
                  href={`https://www.google.com/maps/search/${activity.coordinates}`}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='break-all text-blue-600 hover:underline dark:text-blue-400'
                >
                  {activity.coordinates}
                </a>
              </DetailRow>
            )}
          </div>
        )}

        <SheetFooter className='shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6'>
          <Button
            variant='ghost'
            className='min-h-11 gap-1 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive'
            disabled={!activity || leaving}
            onClick={() => activity && onDelete(activity)}
          >
            <Trash2 className='h-4 w-4' aria-hidden='true' />
            Hapus
          </Button>

          <div className='ms-auto flex flex-wrap justify-end gap-2'>
            <Button
              variant='outline'
              className='min-h-11'
              disabled={leaving}
              onClick={() => void saveBeforeLeaving(() => onOpenChange(false))}
            >
              Tutup
            </Button>
            <Button
              className='min-h-11 gap-1'
              disabled={!activity || leaving}
              onClick={() => void saveBeforeLeaving(onEdit)}
            >
              <Pencil className='h-4 w-4' />
              Edit Detail
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
