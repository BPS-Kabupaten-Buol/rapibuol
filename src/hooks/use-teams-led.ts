import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'

export function useTeamsLed() {
  const { user } = useAuth()
  const userId = user?.id

  return useQuery({
    queryKey: ['user-teams-led', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data } = await supabase
        .from('teams')
        .select('id, name')
        .eq('leader', userId)
      return data ?? []
    },
    enabled: !!userId,
  })
}
