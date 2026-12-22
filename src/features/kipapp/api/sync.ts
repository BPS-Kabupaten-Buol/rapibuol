import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import type { Activity } from '@/features/activities/data/schema'
import {
  syncStatus,
  type Outcome,
  type SyncEntry,
  type SyncStatus,
} from '../lib/sync'

export const syncKey = (userId: string) => ['kip-sync', userId]

async function readEntries(
  userId: string,
  history: boolean,
  activityId?: number
) {
  const rows: SyncEntry[] = []
  for (;;) {
    const query = supabase
      .from(history ? 'kip_sync_history' : 'kip_sync_latest')
      .select('activity_id,revision,outcome,created_at', { count: 'exact' })
      .eq('user_id', userId)
      .order(history ? 'id' : 'activity_id', { ascending: false })
    if (activityId !== undefined) query.eq('activity_id', activityId)
    const { data, count, error } = await query.range(
      rows.length,
      rows.length + 499
    )
    if (error) throw error
    rows.push(...data)
    if (!data.length || rows.length >= (count ?? 0)) return rows
  }
}

export function useKipSync(activities: Activity[], history = false) {
  const userId = useAuth().user?.id ?? ''
  const activityId =
    history && activities.length === 1 ? activities[0].id : undefined
  const query = useQuery({
    queryKey: [...syncKey(userId), history, activityId],
    enabled: !!userId && !!activities.length,
    queryFn: () => readEntries(userId, history, activityId),
    retry: false,
  })
  const latest = useMemo(() => {
    const map = new Map<number, SyncEntry>()
    for (const entry of query.data ?? []) {
      if (!map.has(entry.activity_id)) map.set(entry.activity_id, entry)
    }
    return map
  }, [query.data])
  const statuses = useMemo(() => {
    const map = new Map<number, SyncStatus>()
    for (const row of activities) {
      if (row.user_id === userId && row.kip_revision)
        map.set(row.id, syncStatus(row, latest.get(row.id)))
    }
    return map
  }, [activities, latest, userId])
  return {
    latest,
    statuses,
    entries: query.data,
    isLoading: query.isLoading,
    isError: query.isError || statuses.size !== activities.length,
    refetch: query.refetch,
  }
}

export type SyncWrite = { activity: Activity; outcome: Outcome }

export async function recordSync(
  userId: string,
  attempt: string,
  rows: SyncWrite[]
) {
  const events = rows.map(({ activity, outcome }) => {
    if (
      activity.user_id !== userId ||
      !activity.kip_revision ||
      activity.parent_id != null
    )
      throw new Error('Aktivitas tidak tersedia. Muat ulang RapiBuol.')
    return {
      activity_id: activity.id,
      revision: activity.kip_revision,
      attempt,
      outcome,
    }
  })
  const { error } = await supabase
    .from('kip_sync_history')
    .insert(events)
    .abortSignal(AbortSignal.timeout(9000))
  if (error)
    throw new Error(
      error.code === 'P0001'
        ? error.message
        : 'Riwayat tidak dapat disimpan. Periksa koneksi dan status sebelum mengulang.'
    )
}
