import type { Activity } from '../../activities/data/schema.ts'
import { periodLabel, type SavedPlan } from './rencana.ts'

export type RecapGroup = { plan: SavedPlan; period: string; rows: Activity[] }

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
