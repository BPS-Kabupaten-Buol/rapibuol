import type { Activity } from '../../activities/data/schema.ts'
import { prepareKip } from './export.ts'
import { periodLabel, type SavedPlan } from './rencana.ts'
import { canSend, type SyncStatus } from './sync.ts'

export type RecapGroup = { plan: SavedPlan; period: string; rows: Activity[] }

export function recapReadiness(
  activities: Activity[],
  plans: SavedPlan[],
  userId: string,
  statuses: ReadonlyMap<number, SyncStatus>
) {
  const pending = activities.filter(({ id }) => canSend(statuses.get(id)))
  const { groups } = prepareKip(pending, plans, userId)
  const ready = new Set<number>()
  for (const { rows } of groups.values())
    for (const { id } of rows) ready.add(id)
  return ready
}

export function recapActivityState(
  status: SyncStatus | undefined,
  ready: boolean,
  done: boolean
) {
  if (status === 'synced') return 'synced'
  if (status === 'changed' || status === 'uncertain') return 'review'
  if (!done) return 'unfinished'
  if (!status) return 'unknown'
  return ready ? 'ready' : 'incomplete'
}

export function recapUnassigned(
  activities: Activity[],
  userId: string,
  period?: Pick<SavedPlan, 'mulai' | 'selesai'>
) {
  return activities.filter(
    (row) =>
      row.user_id === userId &&
      row.parent_id == null &&
      !row.kip_rk_id &&
      (!period ||
        (row.date <= period.selesai &&
          (row.end_date ?? row.date) >= period.mulai))
  )
}

export function recapGroups(
  activities: Activity[],
  plans: SavedPlan[],
  userId: string
) {
  const byPlan = new Map<string, Activity[]>()
  for (const activity of activities) {
    const id = activity.kip_rk_id
    if (!id || activity.user_id !== userId || activity.parent_id != null)
      continue
    const rows = byPlan.get(id)
    if (rows) rows.push(activity)
    else byPlan.set(id, [activity])
  }
  return plans.flatMap((plan) => {
    const rows = byPlan.get(plan.id)
    return rows && plan.user_id === userId
      ? [{ plan, period: periodLabel(plan), rows }]
      : []
  })
}
