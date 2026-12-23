import { createFileRoute } from '@tanstack/react-router'
import { KipRecap } from '@/features/kipapp/recap'

export const Route = createFileRoute('/_authenticated/rekap-kipapp/')({
  component: KipRecap,
})
