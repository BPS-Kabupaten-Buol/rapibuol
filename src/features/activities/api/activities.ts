import { supabase } from '@/lib/supabase'
import {
  activityQuantitiesSchema,
  type CreateActivityInput,
  type Activity,
  type UpdateActivityInput,
} from '../data/schema'
import { hasReachedActivityTarget } from '../lib/activity-achievement'

export async function getActivities(userId?: string): Promise<Activity[]> {
  let query = supabase
    .from('activities')
    .select('*')
    .order('date', {
      ascending: false,
    })
    .order('end_time', {
      ascending: false,
    })

  if (userId) {
    query = query.eq('user_id', userId)
  }

  const { data, error } = await query

  if (error) throw error
  return data
}

export async function createActivity(
  input: CreateActivityInput
): Promise<Activity> {
  const quantities = activityQuantitiesSchema.parse({
    volume: input.volume,
    realization: input.realization ?? 0,
  })
  const { data, error } = await supabase
    .from('activities')
    .insert({
      ...input,
      ...quantities,
      is_done:
        input.is_done ||
        hasReachedActivityTarget(quantities.volume, quantities.realization),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateActivity(
  id: number,
  input: UpdateActivityInput
): Promise<Activity> {
  const quantities = activityQuantitiesSchema.partial().parse(input)
  const automaticStatus = hasReachedActivityTarget(
    quantities.volume,
    quantities.realization
  )
    ? { is_done: true }
    : {}
  const { data, error } = await supabase
    .from('activities')
    .update({
      ...input,
      ...quantities,
      ...automaticStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateActivitiesStatus(
  ids: number[],
  isDone: boolean
): Promise<void> {
  if (ids.length === 0) return

  const { error } = await supabase
    .from('activities')
    .update({ is_done: isDone, updated_at: new Date().toISOString() })
    .in('id', ids)

  if (error) throw error
}

export async function deleteActivity(id: number): Promise<void> {
  const { error } = await supabase.from('activities').delete().eq('id', id)

  if (error) throw error
}

export async function deleteActivities(ids: number[]): Promise<void> {
  const { error } = await supabase.from('activities').delete().in('id', ids)

  if (error) throw error
}
