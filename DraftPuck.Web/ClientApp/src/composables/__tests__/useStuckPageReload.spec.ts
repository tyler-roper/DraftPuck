import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useStuckPageReload } from '@/composables/useStuckPageReload'

const MINUTE = 60_000

describe('useStuckPageReload', () => {
  let scope: ReturnType<typeof effectScope>
  let reload: ReturnType<typeof vi.fn>
  let reachable: boolean
  const lastSyncedAt = ref<number>()

  function create() {
    scope = effectScope()
    scope.run(() =>
      useStuckPageReload(lastSyncedAt, { maxSilenceMs: 10 * MINUTE, checkEveryMs: MINUTE, canReachServer: async () => reachable, reload })
    )
  }

  beforeEach(() => {
    vi.useFakeTimers()
    reload = vi.fn()
    reachable = true
    lastSyncedAt.value = undefined
  })

  afterEach(() => {
    scope?.stop()
    vi.useRealTimers()
  })

  it('leaves a page that keeps syncing alone', async () => {
    create()
    for (let i = 0; i < 30; i++) {
      lastSyncedAt.value = Date.now()
      await vi.advanceTimersByTimeAsync(MINUTE)
    }
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads a page that has gone quiet', async () => {
    lastSyncedAt.value = Date.now()
    create()

    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    expect(reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('reloads a page that never loaded', async () => {
    create()
    await vi.advanceTimersByTimeAsync(11 * MINUTE)
    expect(reload).toHaveBeenCalledOnce()
  })

  it("waits for the server to answer, rather than reload into the browser's error page", async () => {
    reachable = false
    create()

    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(reload).not.toHaveBeenCalled()

    reachable = true
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('stops checking when its component goes away', async () => {
    create()
    scope.stop()
    await vi.advanceTimersByTimeAsync(30 * MINUTE)
    expect(reload).not.toHaveBeenCalled()
  })
})
