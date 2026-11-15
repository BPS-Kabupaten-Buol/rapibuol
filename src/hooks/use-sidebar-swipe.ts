import { useEffect, useEffectEvent } from 'react'
import { isSidebarSwipe, canStartSidebarSwipe } from '@/lib/sidebar-swipe'

export function useSidebarSwipe(enabled: boolean, onOpen: () => void) {
  const open = useEffectEvent(onOpen)
  useEffect(() => {
    if (!enabled) return
    let start: { x: number; y: number; time: number } | null = null
    const reset = () => {
      start = null
    }
    const onStart = (event: TouchEvent) => {
      reset()
      if (event.touches.length !== 1 || !canStartSidebarSwipe(event.target))
        return
      const touch = event.touches[0]
      if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return
      start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
    }
    const onMove = (event: TouchEvent) => {
      if (!start) return
      const touch = event.touches[0]
      if (event.touches.length !== 1 || Math.abs(touch.clientY - start.y) > 30)
        reset()
    }
    const onEnd = (event: TouchEvent) => {
      const origin = start
      reset()
      const touch = event.changedTouches[0]
      if (
        origin &&
        touch &&
        event.touches.length === 0 &&
        isSidebarSwipe(origin, {
          x: touch.clientX,
          y: touch.clientY,
          time: event.timeStamp,
        })
      )
        open()
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', reset, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', reset)
    }
  }, [enabled])
}
