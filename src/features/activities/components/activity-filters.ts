import type { SyncStatus } from '../../kipapp/lib/sync.ts'

export type RkFilter = 'all' | 'linked' | 'unlinked'
export type SyncFilter = 'all' | 'unsynced' | SyncStatus

export function matchesActivityFilters(
  rkId: string | null | undefined,
  status: SyncStatus | undefined,
  rkFilter: RkFilter,
  syncFilter: SyncFilter
): boolean {
  if (rkFilter === 'linked' && !rkId) return false
  if (rkFilter === 'unlinked' && rkId) return false
  if (syncFilter === 'all') return true
  if (syncFilter === 'unsynced') {
    return status !== undefined && status !== 'synced'
  }
  return status === syncFilter
}
