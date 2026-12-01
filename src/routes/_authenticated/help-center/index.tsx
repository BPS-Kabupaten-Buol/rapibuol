import { createFileRoute } from '@tanstack/react-router'
import { HelpCenter } from '@/features/help-center'

export const Route = createFileRoute('/_authenticated/help-center/')({
  validateSearch: (search: Record<string, unknown>): { topik?: string } =>
    typeof search.topik === 'string' ? { topik: search.topik } : {},
  component: HelpCenter,
})
