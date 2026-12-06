import { computed, ref } from 'vue'

export interface SwipeActionOptions {
  /** How far (px) to swipe before letting go triggers the action. */
  threshold?: number
  /** How far (px) the element follows the finger at most; past the threshold it moves slower, as if held back. */
  max?: number
}

/** How far (px) a finger moves before the swipe decides whether it's sideways (a swipe) or up and down (a scroll). */
const DECIDE_AFTER = 8

/**
 * Swipe left to act, like swiping a message to reply in a chat app. The element follows the finger (`offset`, px to
 * the left), shows it's ready past the threshold (`isArmed`, with a tap of haptics where phones allow), and letting go
 * then runs the action. Touch only: a mouse drag selects text instead. Bind `handlers` to the element and give it
 * `touch-action: pan-y`, so vertical moves still scroll the page; a vertical move never becomes a swipe.
 */
export function useSwipeAction(onSwipe: () => void, { threshold = 64, max = 96 }: SwipeActionOptions = {}) {
  const offset = ref(0)
  const isSwiping = ref(false)
  const isArmed = computed(() => offset.value >= threshold)

  let start: { x: number; y: number; pointerId: number } | undefined
  let direction: 'sideways' | 'vertical' | undefined

  function reset() {
    start = undefined
    direction = undefined
    isSwiping.value = false
    offset.value = 0
  }

  function onPointerdown(e: PointerEvent) {
    if (e.pointerType !== 'touch' || !e.isPrimary) return
    reset()
    start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId }
  }

  function onPointermove(e: PointerEvent) {
    if (!start || e.pointerId !== start.pointerId) return
    const left = start.x - e.clientX
    const down = e.clientY - start.y

    if (!direction) {
      if (Math.abs(left) < DECIDE_AFTER && Math.abs(down) < DECIDE_AFTER) return
      direction = Math.abs(left) > Math.abs(down) ? 'sideways' : 'vertical'
    }
    if (direction !== 'sideways') return

    const wasArmed = isArmed.value
    isSwiping.value = true
    // Past the threshold the element moves a third as fast, up to the max.
    offset.value = left <= threshold ? Math.max(left, 0) : Math.min(threshold + (left - threshold) / 3, max)
    if (isArmed.value && !wasArmed) navigator.vibrate?.(10)
  }

  function onPointerup(e: PointerEvent) {
    if (!start || e.pointerId !== start.pointerId) return
    const shouldAct = isArmed.value
    reset()
    if (shouldAct) onSwipe()
  }

  return {
    offset,
    isSwiping,
    isArmed,
    // The browser cancels the pointer when it takes over to scroll.
    handlers: { pointerdown: onPointerdown, pointermove: onPointermove, pointerup: onPointerup, pointercancel: reset }
  }
}
