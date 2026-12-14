import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'

export function SubtaskSummary({ activityId }: { activityId: number }) {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: ['subtask-summary', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('activities')
        .select('parent_id, is_done')
        .eq('user_id', user!.id)
        .not('parent_id', 'is', null)
      if (error) throw error
      return data
    },
  })
  const subtasks = data?.filter((item) => item.parent_id === activityId) ?? []
  if (!subtasks.length) return null
  return (
    <span className='text-xs text-muted-foreground'>
      Subtask {subtasks.filter((item) => item.is_done).length}/{subtasks.length}
    </span>
  )
}
