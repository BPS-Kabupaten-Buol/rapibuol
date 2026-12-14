import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronRight,
  Ellipsis,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { createActivity, moveSubtask, updateActivity } from '../api/activities'
import { type Activity } from '../data/schema'
import { useSubtaskDrag } from '../hooks/use-subtask-drag'
import { ActivityDoneToggle } from './activity-done-toggle'

const PREVIEW_SIZE = 5

export function SubtaskList({
  parent,
  items,
  loading,
  failed,
  expanded,
  onExpandedChange,
  onRetry,
  onOpen,
  onDelete,
}: {
  parent: Activity
  items: Activity[]
  loading: boolean
  failed: boolean
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  onRetry: () => void
  onOpen: (activity: Activity) => void
  onDelete: (activity: Activity) => void
}) {
  const titleId = useId()
  const listId = useId()
  const reorderHintId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const submissionPending = useRef(false)
  const firstExtraRowRef = useRef<HTMLLIElement>(null)
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [draft, setDraft] = useState('')
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationKey: ['save-subtask', parent.id],
    retry: false,
    mutationFn: ({
      target,
      description,
    }: {
      target: number | 'new'
      description: string
    }) => {
      if (target !== 'new') return updateActivity(target, { description })
      return createActivity({
        parent_id: parent.id,
        user_id: parent.user_id,
        description,
        date: parent.date,
        end_date: null,
        start_time: null,
        end_time: null,
        assignor: parent.assignor,
        volume: null,
        unit: null,
        is_done: false,
        link_bukti_dukung: null,
        coordinates: null,
      })
    },
    onSuccess: (saved, { target }) => {
      queryClient.setQueryData<Activity[]>(
        ['subtasks', parent.id],
        (current = []) => {
          if (current.some((item) => item.id === saved.id)) {
            return current.map((item) =>
              item.id === saved.id
                ? { ...item, description: saved.description }
                : item
            )
          }
          return [...current, saved]
        }
      )
      if (target === 'new' && inputRef.current) {
        setDraft('')
        inputRef.current.focus()
      } else {
        closeEditor()
      }
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['subtasks', parent.id] }),
        queryClient.invalidateQueries({ queryKey: ['subtask-summary'] }),
      ])
    },
  })
  const completed = items.filter((item) => item.is_done).length
  const canAdd = !parent.is_done && !loading && !failed
  const preview = items.slice(0, PREVIEW_SIZE)
  const hiddenCount = items.length - preview.length
  const visibleItems = expanded ? items : preview
  const editingExtraRow =
    typeof editing === 'number' && !preview.some((item) => item.id === editing)
  const beforeHiddenId = expanded ? null : (items[PREVIEW_SIZE]?.id ?? null)
  const reorder = useMutation({
    mutationKey: ['subtask-order', parent.id],
    mutationFn: ({
      id,
      beforeId,
    }: {
      id: number
      beforeId: number | null
      restoreFocus?: boolean
    }) => moveSubtask(parent.id, id, beforeId),
    onSettled: async (_result, _error, { id, restoreFocus }) => {
      await queryClient.invalidateQueries({ queryKey: ['subtasks', parent.id] })
      if (restoreFocus) {
        requestAnimationFrame(() => {
          listRef.current
            ?.querySelector<HTMLButtonElement>(
              `[data-subtask-id="${id}"] [data-reorder-handle]`
            )
            ?.focus()
        })
      }
    },
    onError: (error) => {
      toast.error(
        typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'PGRST202'
          ? 'Jalankan migrasi urutan subtask untuk mengaktifkan fitur ini.'
          : getErrorMessage(error)
      )
    },
  })
  const sortable = !loading && !failed && visibleItems.length > 1
  const { listRef, drag, start, move, finish } = useSubtaskDrag({
    beforeHiddenId,
    onMove: reorderSubtask,
  })
  const canReorder =
    sortable && !save.isPending && !reorder.isPending && editing == null

  function reorderSubtask({
    id,
    beforeId,
    restoreFocus,
  }: {
    id: number
    beforeId: number | null
    restoreFocus?: boolean
  }) {
    const index = items.findIndex((item) => item.id === id)
    if (
      !canReorder ||
      index < 0 ||
      beforeId === id ||
      beforeId === (items[index + 1]?.id ?? null)
    )
      return

    reorder.mutate({ id, beforeId, restoreFocus })
  }

  useEffect(() => {
    if (editing != null) inputRef.current?.focus()
  }, [editing])

  function openEditor(
    trigger: HTMLButtonElement,
    target: number | 'new',
    description = ''
  ) {
    triggerRef.current = trigger
    save.reset()
    setDraft(description)
    setEditing(target)
  }

  function closeEditor() {
    setEditing(null)
    requestAnimationFrame(() => triggerRef.current?.focus())
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const description = draft.trim()
    if (
      editing != null &&
      description &&
      !submissionPending.current &&
      !save.isPending
    ) {
      submissionPending.current = true
      save.mutate(
        { target: editing, description },
        {
          onSettled: () => {
            submissionPending.current = false
          },
        }
      )
    }
  }

  const editorForm = (
    <form className='min-w-0 flex-1 space-y-2 py-1.5' onSubmit={submit}>
      <Input
        ref={inputRef}
        aria-label='Nama subtask'
        placeholder='Nama subtask'
        className='min-h-11'
        value={draft}
        readOnly={save.isPending}
        onChange={(event) => {
          setDraft(event.target.value)
          if (save.isError) save.reset()
        }}
      />
      <div className='flex flex-wrap gap-1'>
        <Button
          type='submit'
          variant='outline'
          className='min-h-11'
          disabled={!draft.trim() || save.isPending}
        >
          {save.isPending
            ? 'Menyimpan…'
            : editing === 'new'
              ? 'Tambah'
              : 'Simpan'}
        </Button>
        <Button
          type='button'
          variant='ghost'
          className='min-h-11'
          disabled={save.isPending}
          onClick={closeEditor}
        >
          {editing === 'new' && !draft.trim() ? 'Tutup' : 'Batal'}
        </Button>
      </div>
      {save.isError && (
        <p role='alert' className='text-sm text-destructive'>
          {getErrorMessage(save.error)}
        </p>
      )}
    </form>
  )

  return (
    <section aria-labelledby={titleId} className='ms-5 border-s ps-2'>
      <div className='flex flex-wrap items-center justify-between gap-x-2'>
        <div className='flex flex-wrap items-baseline gap-x-2 px-3 py-1.5'>
          <h3 id={titleId} className='text-sm font-semibold'>
            Subtask
          </h3>
          {!loading && !failed && items.length > 0 && (
            <span
              aria-live='polite'
              className='text-xs text-muted-foreground tabular-nums'
            >
              <span aria-hidden='true' className='me-2'>
                ·
              </span>
              {completed}/{items.length} selesai
            </span>
          )}
        </div>
        {canAdd && (
          <Button
            hidden={editing === 'new'}
            type='button'
            variant='ghost'
            className={cn(
              'min-h-11 justify-start gap-1 px-2 text-primary',
              editing === 'new' && 'hidden'
            )}
            disabled={save.isPending}
            onClick={(event) => openEditor(event.currentTarget, 'new')}
          >
            <Plus aria-hidden='true' />
            Tambah subtask
          </Button>
        )}
      </div>
      {editing === 'new' && canAdd && (
        <div className='px-3'>
          {editorForm}
          {save.isSuccess && save.variables.target === 'new' && (
            <p role='status' className='pb-1 text-xs text-muted-foreground'>
              Subtask ditambahkan.
            </p>
          )}
        </div>
      )}

      {loading && (
        <p role='status' className='text-sm text-muted-foreground'>
          Memuat subtask…
        </p>
      )}
      {failed && (
        <div className='flex flex-wrap items-center gap-x-2'>
          <p role='alert' className='text-sm text-destructive'>
            Gagal memuat subtask.
          </p>
          <Button
            type='button'
            variant='ghost'
            className='min-h-11'
            onClick={onRetry}
          >
            Coba lagi
          </Button>
        </div>
      )}
      {items.length > 0 && (
        <ul
          id={listId}
          ref={listRef}
          aria-busy={reorder.isPending}
          className='relative'
        >
          {visibleItems.map((item, index) => (
            <li
              key={item.id}
              data-subtask-id={item.id}
              ref={index === PREVIEW_SIZE ? firstExtraRowRef : undefined}
              className={cn(
                'relative flex items-start gap-1 rounded-md',
                drag?.id === item.id && 'bg-muted/60 opacity-60'
              )}
            >
              {drag?.target?.beforeId === item.id && drag.id !== item.id && (
                <span
                  aria-hidden='true'
                  className='pointer-events-none absolute inset-x-1 top-0 h-0.5 rounded-full bg-primary'
                />
              )}
              {sortable && (
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='h-11 w-8 shrink-0 cursor-grab touch-none text-muted-foreground select-none active:cursor-grabbing'
                  aria-label={`Geser subtask: ${item.description}`}
                  aria-describedby={reorderHintId}
                  aria-keyshortcuts='ArrowUp ArrowDown'
                  data-reorder-handle
                  title='Seret untuk mengubah urutan'
                  aria-disabled={!canReorder}
                  onPointerDown={(event) => {
                    if (canReorder) start(event, item.id)
                  }}
                  onPointerMove={move}
                  onPointerUp={(event) => finish(event, true)}
                  onPointerCancel={(event) => finish(event, false)}
                  onLostPointerCapture={(event) => finish(event, false)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowUp' && index > 0) {
                      event.preventDefault()
                      reorderSubtask({
                        id: item.id,
                        beforeId: visibleItems[index - 1].id,
                        restoreFocus: true,
                      })
                    } else if (
                      event.key === 'ArrowDown' &&
                      index < visibleItems.length - 1
                    ) {
                      event.preventDefault()
                      reorderSubtask({
                        id: item.id,
                        beforeId: visibleItems[index + 2]?.id ?? beforeHiddenId,
                        restoreFocus: true,
                      })
                    }
                  }}
                >
                  <GripVertical aria-hidden='true' />
                </Button>
              )}
              <ActivityDoneToggle
                activity={item}
                disabled={parent.is_done}
                largeTarget
              />
              <button
                hidden={editing === item.id}
                type='button'
                className={cn(
                  'min-h-11 min-w-0 flex-1 rounded-md px-1 py-1.5 text-start text-sm wrap-anywhere hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:bg-muted',
                  item.is_done && 'text-muted-foreground line-through'
                )}
                aria-label={`Ubah nama subtask: ${item.description}`}
                disabled={save.isPending}
                onClick={(event) =>
                  openEditor(event.currentTarget, item.id, item.description)
                }
              >
                {item.description}
              </button>
              {editing === item.id ? (
                editorForm
              ) : (
                <div className='flex shrink-0'>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    className='size-11 text-muted-foreground'
                    aria-label={`Buka detail subtask: ${item.description}`}
                    title='Buka detail subtask'
                    onClick={() => onOpen(item)}
                  >
                    <ChevronRight aria-hidden='true' />
                  </Button>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        className='size-11 text-muted-foreground'
                        aria-label={`Opsi subtask: ${item.description}`}
                        disabled={save.isPending}
                      >
                        <Ellipsis aria-hidden='true' />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end'>
                      <DropdownMenuItem
                        variant='destructive'
                        className='min-h-11'
                        onSelect={() => onDelete(item)}
                      >
                        <Trash2 aria-hidden='true' />
                        Hapus subtask
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </li>
          ))}
          {drag?.target && drag.target.beforeId === beforeHiddenId && (
            <li
              aria-hidden='true'
              className='pointer-events-none absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-primary'
            />
          )}
        </ul>
      )}
      {sortable && (
        <span id={reorderHintId} className='sr-only'>
          Seret atau tekan panah atas dan bawah untuk mengubah urutan.
        </span>
      )}
      {reorder.isPending && (
        <p role='status' className='px-3 text-xs text-muted-foreground'>
          Menyimpan urutan…
        </p>
      )}

      {hiddenCount > 0 && (
        <Button
          type='button'
          variant='ghost'
          className='min-h-11 justify-start gap-2 px-3 text-muted-foreground'
          aria-expanded={expanded}
          aria-controls={listId}
          disabled={
            !!drag || reorder.isPending || (expanded && editingExtraRow)
          }
          onClick={(event) => {
            const button = event.currentTarget
            onExpandedChange(!expanded)
            requestAnimationFrame(() => {
              if (expanded) {
                button.scrollIntoView({ block: 'nearest' })
              } else {
                firstExtraRowRef.current
                  ?.querySelector<HTMLButtonElement>('button:enabled')
                  ?.focus()
              }
            })
          }}
        >
          <ChevronDown
            aria-hidden='true'
            className={cn(expanded && 'rotate-180')}
          />
          {expanded ? 'Ringkas daftar' : `Lihat ${hiddenCount} subtask lainnya`}
        </Button>
      )}
    </section>
  )
}
