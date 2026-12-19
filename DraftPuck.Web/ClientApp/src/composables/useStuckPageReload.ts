import { onScopeDispose, type Ref } from 'vue'
import { browserReloadDeps, reloadForNewVersion } from '@/helpers/staleAppHelpers'

export interface StuckPageReloadOptions {
  /** How long without a successful sync before the page counts as stuck. */
  maxSilenceMs?: number
  checkEveryMs?: number
  /** Whether the server answers: reloading while it can't be reached would leave a browser error page up for good. */
  canReachServer?: () => Promise<boolean>
  reload?: () => void
}

/**
 * The last resort for a page left running unattended (the TV page): when it hasn't synced for a while despite the
 * connection's own retries, reload it, which also brings in a newer app if one was deployed. Only once the server
 * answers, and not more than once a minute (the stale-app guard).
 * @param lastSyncedAt When the page last synced (ms since the epoch), or undefined if it never has.
 */
export function useStuckPageReload(lastSyncedAt: Ref<number | undefined>, options: StuckPageReloadOptions = {}) {
  const maxSilenceMs = options.maxSilenceMs ?? 16 * 60_000
  const canReachServer = options.canReachServer ?? serverAnswers
  const reload = options.reload ?? (() => reloadForNewVersion(window.location.pathname + window.location.search, browserReloadDeps()))
  const startedAt = Date.now()
  let isChecking = false

  const timer = window.setInterval(check, options.checkEveryMs ?? 60_000)
  onScopeDispose(() => window.clearInterval(timer))

  async function check() {
    if (isChecking || document.hidden) return
    if (Date.now() - (lastSyncedAt.value ?? startedAt) <= maxSilenceMs) return

    isChecking = true
    try {
      if (await canReachServer()) reload()
    } finally {
      isChecking = false
    }
  }
}

async function serverAnswers(): Promise<boolean> {
  try {
    const response = await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' })
    return response.ok
  } catch {
    return false
  }
}
