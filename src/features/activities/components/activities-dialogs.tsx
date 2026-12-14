import { useEffect, useEffectEvent, useState } from 'react'
import { format } from 'date-fns'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { deleteActivity } from '@/features/activities/api/activities'
import { GoogleTasksImportDialog } from '@/features/google-tasks/components/google-tasks-import-dialog'
import { type Activity } from '../data/schema'
import { openActivityDrawerHistory } from '../lib/drawer-history'
import { ActivitiesImportDialog } from './activities-import-dialog'
import { ActivitiesMutateDrawer } from './activities-mutate-drawer'
import { useActivities } from './activities-provider'
import { ActivityDetailDrawer } from './activity-detail-drawer'

export function ActivitiesDialogs() {
  const {
    open,
    setOpen,
    currentRow,
    setCurrentRow,
    defaultDate,
    defaultQuadrant,
    detailActivity,
    setDetailActivity,
    duplicateFrom,
    setDuplicateFrom,
  } = useActivities()
  const queryClient = useQueryClient()
  const [subtaskParent, setSubtaskParent] = useState<Activity | null>(null)
  const activeParent =
    detailActivity?.parent_id === subtaskParent?.id ? subtaskParent : null
  const { history } = useRouter()
  const drawerOpen = !!detailActivity || open === 'create' || open === 'update'
  const closeDrawer = useEffectEvent(() => {
    setDetailActivity(null)
    setOpen(null)
    setCurrentRow(null)
    setDuplicateFrom(null)
    setSubtaskParent(null)
  })
  useEffect(() => {
    if (drawerOpen) return openActivityDrawerHistory(history, closeDrawer)
  }, [drawerOpen, history])

  const deleteMutation = useMutation({
    mutationFn: (activity: Activity) => deleteActivity(activity.id),
    onSuccess: (_result, deleted) => {
      if (deleted.parent_id != null) {
        queryClient.setQueryData<Activity[]>(
          ['subtasks', deleted.parent_id],
          (items) => items?.filter((item) => item.id !== deleted.id)
        )
      }
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.invalidateQueries({ queryKey: ['subtasks'] })
      queryClient.invalidateQueries({ queryKey: ['subtask-summary'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_period'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['heatmap'] })
      toast.success(
        deleted.parent_id == null
          ? 'Aktivitas berhasil dihapus'
          : 'Subtask berhasil dihapus'
      )
    },
    onError: (_error, activity) => {
      toast.error(
        activity.parent_id == null
          ? 'Gagal menghapus aktivitas'
          : 'Gagal menghapus subtask'
      )
    },
  })

  return (
    <>
      <ActivityDetailDrawer
        open={!!detailActivity}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setDetailActivity(null)
            setSubtaskParent(null)
          }
        }}
        activity={detailActivity}
        parentActivity={activeParent}
        onBackToParent={() => setDetailActivity(activeParent)}
        onOpenSubtask={(activity) => {
          setSubtaskParent(detailActivity)
          setDetailActivity(activity)
        }}
        onEdit={(activity) => {
          setDetailActivity(null)
          setCurrentRow(activity)
          setOpen('update')
        }}
        onDelete={(activity) => {
          setDetailActivity((current) =>
            current?.id === activity.id ? null : current
          )
          setCurrentRow(activity)
          setOpen('delete')
        }}
        onDuplicate={(activity) => {
          setDetailActivity(null)
          setDuplicateFrom(activity)
          setOpen('create')
        }}
        onNotesSaved={(activity, notes) => {
          // Abaikan hasil simpan yang datang setelah drawer ditutup.
          setDetailActivity((current) =>
            current?.id === activity.id ? { ...current, notes } : current
          )
        }}
        onRealizationSaved={(activity, realization) => {
          setDetailActivity((current) =>
            current?.id === activity.id ? { ...current, realization } : current
          )
        }}
      />

      <ActivitiesMutateDrawer
        key={`activity-create-${defaultDate ? format(defaultDate, 'yyyy-MM-dd') : 'today'}-${defaultQuadrant ?? 'none'}-${duplicateFrom?.id ?? 'new'}`}
        open={open === 'create'}
        onOpenChange={() => {
          setOpen(null)
          setDuplicateFrom(null)
          if (duplicateFrom?.parent_id === subtaskParent?.id && subtaskParent) {
            setDetailActivity(subtaskParent)
          }
        }}
        defaultDate={defaultDate ?? undefined}
        defaultQuadrant={defaultQuadrant}
        duplicateFrom={duplicateFrom}
        parentActivity={
          duplicateFrom?.parent_id === subtaskParent?.id ? subtaskParent : null
        }
      />

      <ActivitiesImportDialog
        key='tasks-import'
        open={open === 'import'}
        onOpenChange={() => setOpen('import')}
      />

      <GoogleTasksImportDialog
        open={open === 'google-tasks'}
        onOpenChange={() => setOpen('google-tasks')}
      />

      {currentRow && (
        <>
          <ActivitiesMutateDrawer
            key={`activity-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen(null)
              if (
                currentRow.parent_id &&
                currentRow.parent_id === subtaskParent?.id
              ) {
                setDetailActivity(currentRow)
                setCurrentRow(null)
                return
              }
              setTimeout(() => {
                setCurrentRow(null)
              }, 500)
            }}
            onSaved={(saved) => {
              if (saved.parent_id && saved.parent_id === subtaskParent?.id) {
                setDetailActivity(saved)
              }
            }}
            currentRow={currentRow}
            parentActivity={
              currentRow.parent_id === subtaskParent?.id ? subtaskParent : null
            }
          />

          <ConfirmDialog
            key='activity-delete'
            destructive
            open={open === 'delete'}
            onOpenChange={(isOpen) => {
              if (isOpen || deleteMutation.isPending) return
              setOpen(null)
              setCurrentRow(null)
              if (
                !detailActivity &&
                currentRow.parent_id &&
                currentRow.parent_id === subtaskParent?.id
              ) {
                setDetailActivity(currentRow)
              }
            }}
            handleConfirm={() => {
              deleteMutation.mutate(currentRow, {
                onSuccess: () => {
                  setOpen(null)
                  setCurrentRow(null)
                  if (
                    !detailActivity &&
                    currentRow.parent_id &&
                    currentRow.parent_id === subtaskParent?.id
                  ) {
                    setDetailActivity(subtaskParent)
                  }
                },
              })
            }}
            isLoading={deleteMutation.isPending}
            cancelBtnText='Batal'
            className='max-w-md'
            title={
              currentRow.parent_id
                ? 'Hapus subtask ini?'
                : 'Hapus aktivitas ini?'
            }
            desc={
              <>
                Anda akan menghapus{' '}
                {currentRow.parent_id ? 'subtask' : 'aktivitas'}{' '}
                <span className='font-bold'>{currentRow.description}</span>{' '}
                <br />
                {!currentRow.parent_id && (
                  <>
                    Subtask yang terkait juga akan dihapus.
                    <br />
                  </>
                )}
                Tindakan ini tidak dapat dibatalkan.
              </>
            }
            confirmText='Hapus'
          />
        </>
      )}
    </>
  )
}
