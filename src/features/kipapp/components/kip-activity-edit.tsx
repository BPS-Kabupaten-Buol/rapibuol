import { useEffect, useEffectEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { ActivitiesMutateDrawer } from '@/features/activities/components/activities-mutate-drawer'
import type { Activity } from '@/features/activities/data/schema'
import { openActivityDrawerHistory } from '@/features/activities/lib/drawer-history'

export type KipEditSelection = {
  activity: Activity
  trigger: HTMLButtonElement
}

export function KipActivityEdit({
  selection,
  close,
  onSaved,
}: {
  selection: KipEditSelection | undefined
  close: () => void
  onSaved?: (activity: Activity) => void
}) {
  const { history } = useRouter()
  const open = !!selection
  const closeOnBack = useEffectEvent(() => close())
  useEffect(() => {
    if (open) return openActivityDrawerHistory(history, closeOnBack)
  }, [history, open])

  if (!selection) return null
  return (
    <ActivitiesMutateDrawer
      key={selection.activity.id}
      open
      currentRow={selection.activity}
      onOpenChange={(open) => {
        if (!open) close()
      }}
      onSaved={onSaved}
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        if (selection.trigger.isConnected) selection.trigger.focus()
      }}
    />
  )
}
