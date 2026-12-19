import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useWakeLock } from '@/composables/useWakeLock'

let hidden = false
Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })

function setVisible(visible: boolean) {
  hidden = !visible
  document.dispatchEvent(new Event('visibilitychange'))
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('useWakeLock', () => {
  let scope: ReturnType<typeof effectScope>
  let locks: { released: boolean; release: ReturnType<typeof vi.fn> }[]
  let request: ReturnType<typeof vi.fn>

  beforeEach(() => {
    hidden = false
    locks = []
    request = vi.fn(async () => {
      const lock = { released: false, release: vi.fn(async () => void (lock.released = true)) }
      locks.push(lock)
      return lock
    })
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  })

  afterEach(() => {
    scope?.stop()
    delete (navigator as { wakeLock?: unknown }).wakeLock
  })

  const create = () => {
    scope = effectScope()
    scope.run(() => useWakeLock())
  }

  it('keeps the screen on, and takes the lock again when the page comes back', async () => {
    create()
    await flush()
    expect(request).toHaveBeenCalledWith('screen')

    // The browser releases it while hidden.
    setVisible(false)
    locks[0].released = true
    await flush()
    expect(request).toHaveBeenCalledOnce()

    setVisible(true)
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('does not ask again while it holds the lock', async () => {
    create()
    await flush()
    setVisible(true)
    await flush()
    expect(request).toHaveBeenCalledOnce()
  })

  it('lets the screen sleep again when its component goes away', async () => {
    create()
    await flush()
    scope.stop()
    expect(locks[0].release).toHaveBeenCalled()

    setVisible(true)
    await flush()
    expect(request).toHaveBeenCalledOnce()
  })

  it('does nothing where the browser has no wake lock, or refuses it', async () => {
    request.mockRejectedValueOnce(new Error('NotAllowedError'))
    create()
    await flush()

    delete (navigator as { wakeLock?: unknown }).wakeLock
    expect(() => create()).not.toThrow()
  })
})
