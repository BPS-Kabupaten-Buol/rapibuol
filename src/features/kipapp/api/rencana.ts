import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import type { Activity } from '@/features/activities/data/schema'
import { type Plan, type SavedPlan, assignmentRows } from '../lib/rencana'

export function usePlans(enabled: boolean) {
  const { user } = useAuth()
  const userId = user?.id
  return useQuery({
    queryKey: ['kip-rk', userId],
    enabled: enabled && !!userId,
    retry: false,
    queryFn: async () => {
      if (!userId) throw new Error('Silakan masuk kembali.')
      const plans: SavedPlan[] = []
      while (true) {
        const { data, error, count } = await supabase
          .from('kip_rencana_kinerja')
          .select('*', { count: 'exact' })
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
