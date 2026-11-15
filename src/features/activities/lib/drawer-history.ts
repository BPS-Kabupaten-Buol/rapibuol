import type { RouterHistory } from '@tanstack/react-router'

export function openActivityDrawerHistory(
  history: RouterHistory,
  onBack: () => void
) {
  const { href, state } = history.location
  // Entri dengan URL yang sama juga melindungi halaman yang dibuka langsung.
  history.push(href, state)
  history.flush()
  const key = history.location.state.__TSR_key
  const unsubscribe = history.subscribe(({ location }) => {
    if (location.state.__TSR_key !== key) onBack()
  })

  return () => {
    unsubscribe()
    if (history.location.state.__TSR_key === key) history.back()
  }
}
