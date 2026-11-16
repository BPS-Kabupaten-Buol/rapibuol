import type { RouterHistory } from '@tanstack/react-router'

declare module '@tanstack/react-router' {
  interface HistoryState {
    activityDrawer?: boolean
  }
}

export function openActivityDrawerHistory(
  history: RouterHistory,
  onBack: () => void
) {
  const { href, state } = history.location
  // Entri dengan URL yang sama juga melindungi halaman yang dibuka langsung.
  history.push(href, {
    ...state,
    activityDrawer: true,
    __hashScrollIntoViewOptions: false,
  })
  history.flush()
  const { pathname } = history.location
  const index = history.location.state.__TSR_index
  const unsubscribe = history.subscribe(({ location }) => {
    // REPLACE saat data tabel berubah tetap memakai entri drawer yang sama.
    if (location.state.__TSR_index !== index || location.pathname !== pathname)
      onBack()
  })

  return () => {
    unsubscribe()
    if (
      history.location.state.__TSR_index === index &&
      history.location.pathname === pathname
    )
      history.back()
  }
}
