import { onScopeDispose } from 'vue'

/**
 * Keeps the screen on while the page is shown (the TV page, on a laptop or TV that would otherwise sleep). The browser
 * drops the lock whenever the page is hidden, so it's taken again each time the page comes back. Does nothing where
 * the browser can't hold one.
 */
export function useWakeLock() {
  let lock: WakeLockSentinel | undefined
  let isDisposed = false

  async function acquire() {
    if (isDisposed || document.hidden || !('wakeLock' in navigator) || (lock && !lock.released)) return
    try {
      lock = await navigator.wakeLock.request('screen')
      if (isDisposed) await lock.release()
    } catch {
      // Refused (battery saver, a policy): the screen may sleep, nothing else to do.
    }
  }

  const onVisibilityChange = () => acquire()
  document.addEventListener('visibilitychange', onVisibilityChange)
  acquire()

  onScopeDispose(() => {
    isDisposed = true
    document.removeEventListener('visibilitychange', onVisibilityChange)
    lock?.release().catch(() => {})
  })
}
