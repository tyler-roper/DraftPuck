import { describe, expect, it, vi } from 'vitest'
import { useSwipeAction } from '@/composables/useSwipeAction'

const pointer = (clientX: number, clientY = 100, extra: Partial<PointerEvent> = {}) =>
  ({ pointerType: 'touch', isPrimary: true, pointerId: 1, clientX, clientY, ...extra }) as PointerEvent

function setup() {
  const onSwipe = vi.fn()
  const swipe = useSwipeAction(onSwipe, { threshold: 60, max: 90 })
  const { pointerdown, pointermove, pointerup, pointercancel } = swipe.handlers
  /** A finger going down at x=300 and moving through the given x positions (and y, if given). */
  const drag = (...moves: [number, number?][]) => {
    pointerdown(pointer(300))
    for (const [x, y] of moves) pointermove(pointer(x, y))
  }
  return { onSwipe, swipe, drag, pointerup, pointercancel, pointerdown }
}

describe('useSwipeAction', () => {
  it('follows a finger swiping left and acts when let go past the threshold', () => {
    const { onSwipe, swipe, drag, pointerup } = setup()

    drag([280], [230])
    expect(swipe.offset.value).toBeCloseTo(60 + 10 / 3) // past the threshold, a third as fast
    expect(swipe.isArmed.value).toBe(true)

    pointerup(pointer(230))
    expect(onSwipe).toHaveBeenCalledOnce()
    expect(swipe.offset.value).toBe(0)
  })

  it('does nothing when let go before the threshold', () => {
    const { onSwipe, swipe, drag, pointerup } = setup()

    drag([280], [260])
    expect(swipe.offset.value).toBe(40)
    expect(swipe.isArmed.value).toBe(false)

    pointerup(pointer(260))
    expect(onSwipe).not.toHaveBeenCalled()
    expect(swipe.offset.value).toBe(0)
  })

  it('backs out when the finger comes back before letting go', () => {
    const { onSwipe, drag, pointerup } = setup()

    drag([280], [220], [270])
    pointerup(pointer(270))

    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('moves slower past the threshold, and no further than the max', () => {
    const { swipe, drag } = setup()

    drag([280], [0])

    expect(swipe.offset.value).toBe(90)
  })

  it('never moves right', () => {
    const { swipe, drag } = setup()

    drag([290], [400])

    expect(swipe.offset.value).toBe(0)
  })

  // Scrolling the feed starts with a finger moving mostly up or down; it must stay a scroll, however it wanders.
  it('leaves a vertical move to scroll, even if it later goes sideways', () => {
    const { onSwipe, swipe, drag, pointerup } = setup()

    drag([298, 130], [200, 140])
    pointerup(pointer(200, 140))

    expect(swipe.offset.value).toBe(0)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('lets the browser take over: a cancelled pointer does nothing', () => {
    const { onSwipe, swipe, drag, pointercancel, pointerup } = setup()

    drag([280], [220])
    pointercancel(pointer(220))
    pointerup(pointer(220))

    expect(swipe.offset.value).toBe(0)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('ignores a mouse, which drags to select text', () => {
    const { onSwipe, swipe, pointerup } = setup()
    const { pointerdown, pointermove } = swipe.handlers

    pointerdown(pointer(300, 100, { pointerType: 'mouse' }))
    pointermove(pointer(200, 100, { pointerType: 'mouse' }))
    pointerup(pointer(200, 100, { pointerType: 'mouse' }))

    expect(swipe.offset.value).toBe(0)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('taps haptics once, when the swipe becomes ready', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { vibrate })
    const { drag } = setup()

    drag([280], [230], [220], [250], [225])

    expect(vibrate).toHaveBeenCalledTimes(2) // armed, disarmed, armed again
    vi.unstubAllGlobals()
  })
})
