type SwipePoint = { x: number; y: number; time: number }

export function isSidebarSwipe(start: SwipePoint, end: SwipePoint) {
  const distance = start.x - end.x
  return (
    distance >= 80 &&
    Math.abs(end.y - start.y) <= 30 &&
    end.time - start.time <= 600
  )
}

export function canStartSidebarSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'
    )
  )
    return false
  if (
    target.closest(
      'input, textarea, select, button, a, [role="button"], [role="slider"], [role="combobox"], [contenteditable]:not([contenteditable="false"]), [draggable="true"]'
    )
  )
    return false
  for (
    let element: Element | null = target;
    element;
    element = element.parentElement
  ) {
    if (
      element.scrollWidth > element.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(element).overflowX)
    )
      return false
  }
  return true
}
