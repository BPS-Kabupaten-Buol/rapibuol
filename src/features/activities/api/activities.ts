import { supabase } from '@/lib/supabase'
import {
  activityQuantitiesSchema,
  type CreateActivityInput,
  type Activity,
  type UpdateActivityInput,
} from '../data/schema'
import { isMissingColumn } from '../lib/schema-column-error'

export async function getActivities(userId?: string): Promise<Activity[]> {
  let query = supabase
    .from('activities')
    .select('*')
    .is('parent_id', null)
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

export async function getSubtasks(parentId: number): Promise<Activity[]> {
  const siblings = () =>
    supabase.from('activities').select('*').eq('parent_id', parentId)
  const ordered = await siblings()
    .order('subtask_position', { nullsFirst: false })
    .order('created_at')
    .order('id')
  const { data, error } = isMissingColumn(ordered.error, 'subtask_position')
    ? await siblings().order('created_at').order('id')
    : ordered

  if (error) throw error
  return data
}

export async function moveSubtask(
  parentId: number,
  subtaskId: number,
  beforeId: number | null
): Promise<void> {
  const { error } = await supabase.rpc('move_subtask', {
    p_parent_id: parentId,
    p_subtask_id: subtaskId,
    p_before_id: beforeId,
  })
  if (error) throw error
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
      is_done: input.is_done,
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
  const { data, error } = await supabase
    .from('activities')
    .update({
      ...input,
      ...quantities,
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
