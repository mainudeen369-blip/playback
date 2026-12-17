export const DICE_STRIP_H = 92
export const DICE_STRIP_W = 112

export function measureBoard(slot: HTMLElement) {
  const w = Math.max(0, slot.clientWidth)
  const h = Math.max(0, slot.clientHeight)
  const wide = w >= 720
  const size = wide ? Math.min(h, w - DICE_STRIP_W) : Math.min(w, h - DICE_STRIP_H)
  return Math.max(220, Math.floor(size))
}

export function watchBoard(slot: HTMLElement, onSize: (size: number) => void) {
  const fit = () => onSize(measureBoard(slot))
  const run = () => {
    fit()
    requestAnimationFrame(fit)
  }
  run()
  const observer = new ResizeObserver(run)
  observer.observe(slot)
  window.addEventListener('resize', run)
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', run)
  }
}
