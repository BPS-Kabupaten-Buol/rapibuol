import { createFileRoute } from '@tanstack/react-router'
import { PlanManager } from '@/features/kipapp'

export const Route = createFileRoute('/_authenticated/rk-kipapp/')({
  component: PlanManager,
})
