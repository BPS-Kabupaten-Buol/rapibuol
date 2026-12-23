import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import type { Activity } from '@/features/activities/data/schema'
import {
  syncStatus,
  type Identity,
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
    const query = (
      history
        ? supabase
            .from('kip_sync_history')
            .select('activity_id,revision,outcome,created_at,remote_id', {
              count: 'exact',
            })
        : supabase
            .from('kip_sync_latest')
            .select(
              'activity_id,revision,outcome,created_at,remote_id,remote_hash,baseline_revision,event_id',
              { count: 'exact' }
            )
    )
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

export type SyncWrite = {
  activity: Activity
  outcome: Outcome
  identity?: Identity
  replaces?: string
}

export async function recordSync(
  userId: string,
  attempt: string,
  rows: SyncWrite[]
) {
  const events = rows.map(({ activity, outcome, identity, replaces }) => {
    if (
      [
        'saved',
        'matched',
        'editing',
        'updated',
        'edit-blocked',
        'edit-uncertain',
      ].includes(outcome) !== !!identity
    )
      throw new Error('Identitas kegiatan KiPApp tidak sesuai.')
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
      remote_id: identity?.remote_id ?? null,
      remote_hash: identity?.remote_hash ?? null,
      replaces_id: replaces ?? null,
    }
  })
  const { error } = await supabase
    .from('kip_sync_history')
    .insert(events)
    .abortSignal(AbortSignal.timeout(9000))
  if (error)
    throw new Error(
      error.code === '23505'
        ? 'ID KiPApp atau revisi aktivitas sudah digunakan. Muat ulang dan cocokkan kembali.'
        : error.code === 'P0001'
          ? error.message
          : 'Riwayat tidak dapat disimpan. Periksa koneksi dan status sebelum mengulang.'
    )
}
