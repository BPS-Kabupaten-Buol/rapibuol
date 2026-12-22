import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import { type Plan, type SavedPlan } from '../lib/rencana'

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

export async function importPlans(plans: Plan[]) {
  const synced_at = new Date().toISOString()
  const { error } = await supabase.from('kip_rencana_kinerja').upsert(
    plans.map((plan) => ({ ...plan, synced_at })),
    { onConflict: 'user_id,tahun,periode,kip_rk_id' }
  )
  if (error) throw error
}
