import { nextTick, onScopeDispose, ref, type Ref } from 'vue'

/**
 * Events shown one at a time, each for a few seconds: drinks given to you, callouts, and the TV page's celebrations.
 * Events that arrive while one is showing wait their turn. Between events nothing is shown for a tick, so the animation
 * starts again rather than swapping in place.
 * @param durationMs How long each event shows, or a function giving it per event.
 */
export function useEventQueue<T = LobbyEvent>(durationMs: number | ((event: T) => number) = 5000) {
  const current = ref<T>() as Ref<T | undefined>
  const waiting: T[] = []
  let timer: number | undefined

  function enqueue(event: T) {
    waiting.push(event)
    if (timer === undefined) showNext()
  }

  /** How many events are waiting behind the one showing. */
  const waitingCount = () => waiting.length

  function showNext() {
    const next = waiting.shift()
    if (next === undefined) {
      timer = undefined
      return
    }

    current.value = next
    const duration = typeof durationMs === 'function' ? durationMs(next) : durationMs
    timer = window.setTimeout(async () => {
      current.value = undefined
      await nextTick()
      showNext()
    }, duration)
  }

  onScopeDispose(() => window.clearTimeout(timer))

  return { current, enqueue, waitingCount }
}
