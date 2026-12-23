import { useQuery } from '@tanstack/react-query'
import { checkExtension, compareVersions } from '../lib/extension'

export function useExtension() {
  const { data, refetch, isFetching, dataUpdatedAt } = useQuery({
    queryKey: ['kipapp-extension'],
    queryFn: checkExtension,
    networkMode: 'always',
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  })
  const { installed, catalog } = data ?? {}
  const outdated =
    !!installed && !!catalog && compareVersions(installed, catalog.latest) < 0
  const incompatible =
    !!installed && !!catalog && compareVersions(installed, catalog.minimum) < 0
  return {
    installed,
    catalog,
    outdated,
    incompatible,
    refetch,
    isFetching,
    dataUpdatedAt,
  }
}
