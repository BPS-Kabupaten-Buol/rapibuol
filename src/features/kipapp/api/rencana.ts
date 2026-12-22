import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import type { Activity } from '@/features/activities/data/schema'
import {
  type Plan,
  type SavedPlan,
  type ManagedPlan,
  assignmentRows,
  planChanges,
} from '../lib/rencana'

export function usePlans(enabled: boolean, withUsage = false) {
  const { user } = useAuth()
  const userId = user?.id
  return useQuery({
    queryKey: ['kip-rk', userId, withUsage],
    enabled: enabled && !!userId,
    retry: false,
    refetchOnMount: withUsage ? 'always' : true,
    queryFn: async () => {
      if (!userId) throw new Error('Silakan masuk kembali.')
      const plans: ManagedPlan[] = []
      while (true) {
        const table = supabase.from('kip_rencana_kinerja')
        const query = withUsage
          ? table.select('*, activities!activities_kip_owner_fk(count)', {
              count: 'exact',
            })
          : table.select('*', { count: 'exact' })
        const { data, error, count } = await query
          .eq('user_id', userId)
          .order('mulai', { ascending: false })
          .order('id')
          .range(plans.length, plans.length + 499)
        if (error) throw error
        plans.push(...data)
        if (!data.length || plans.length >= (count ?? 0)) return plans
      }
    },
  })
}

export async function planActivities(userId: string, planId: string) {
  const rows: Pick<Activity, 'id' | 'date' | 'description'>[] = []
  while (true) {
    const { data, count, error } = await supabase
      .from('activities')
      .select('id,date,description', { count: 'exact' })
      .eq('user_id', userId)
      .eq('kip_rk_id', planId)
      .order('date', { ascending: false })
      .order('id')
      .range(rows.length, rows.length + 499)
    if (error) throw error
    rows.push(...data)
    if (!data.length || rows.length >= (count ?? 0)) return rows
  }
}

export async function changePlan(
  plan: ManagedPlan,
  changes: Pick<Plan, 'nama' | 'jenis' | 'jumlah_iki'> | null
) {
  const table = supabase.from('kip_rencana_kinerja')
  const query = changes
    ? table.update({
        ...planChanges.parse(changes),
        synced_at: new Date().toISOString(),
      })
    : table.delete()
  const { data, error } = await query
    .eq('user_id', plan.user_id)
    .eq('id', plan.id)
    .eq('synced_at', plan.synced_at)
    .select('id')
    .maybeSingle()
  if (error?.code === '23503')
    throw new Error(
      'RK masih dipakai. Pindahkan aktivitas ke RK lain sebelum menghapusnya.'
    )
  if (!changes && error?.code === '42501')
    throw new Error(
      'Tidak dapat menghapus RK. Periksa izin dan migrasi 2026-12-22-kip-delete-plan.sql.'
    )
  if (error) throw error
  if (!data)
    throw new Error(
      'RK sudah berubah atau dihapus. Tutup dialog dan periksa daftar terbaru.'
    )
}

export async function deletePlans(plans: ManagedPlan[]) {
  if (!plans.length || plans.some((p) => p.activities?.[0]?.count !== 0))
    throw new Error('Pilih RK yang belum digunakan oleh aktivitas.')
  if (plans.length === 1) return changePlan(plans[0], null)
  const { error } = await supabase.rpc('delete_kip_plans', {
    p_rows: plans.map(({ id, synced_at }) => ({ id, synced_at })),
  })
  if (error?.code === '23503')
    throw new Error('Ada RK yang masih dipakai. Tidak ada RK yang dihapus.')
  if (error?.code === 'PGRST202')
    throw new Error(
      'Jalankan migrasi 2026-12-22-kip-delete-plans.sql untuk mengaktifkan hapus massal.'
    )
  if (error) throw error
}

export async function assignPlan(activities: Activity[], plan: SavedPlan) {
  const { data, error } = await supabase.rpc('assign_activity_rk', {
    p_plan_id: plan.id,
    p_rows: assignmentRows(activities, plan),
  })
  if (error?.code === 'PGRST202')
    throw new Error(
      'Pemetaan RK belum tersedia. Jalankan migrasi 2026-12-22-kip-assign-activities.sql di Supabase.'
    )
  if (error) throw error
  return data as number
}

export async function importPlans(plans: Plan[]) {
  const synced_at = new Date().toISOString()
  const { error } = await supabase.from('kip_rencana_kinerja').upsert(
    plans.map((plan) => ({ ...plan, synced_at })),
    { onConflict: 'user_id,tahun,periode,kip_rk_id' }
  )
  if (error) throw error
}
