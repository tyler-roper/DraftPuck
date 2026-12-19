import { watch } from 'vue'
import { useEventQueue } from '@/composables/useEventQueue'
import { celebrationFor, type Celebration, type TvTheme } from '@/helpers/tvHelpers'
import type FeedItem from '@/models/feedItem'

/** More new items than this at once is a catch-up (a resync after the connection dropped), not news to celebrate. */
const MAX_LIVE_BURST = 6
/** Banners waiting beyond this are skipped, so the screen doesn't fall minutes behind; takeovers always wait their turn. */
const MAX_WAITING_BANNERS = 3

export interface TvCelebrationSources {
  /** The feed, oldest first, its text filled in. */
  items: () => FeedItem[]
  lobby: () => Lobby | undefined
  theme: TvTheme
  /** Whether the page has loaded: what's already there when it does isn't news. */
  isReady: () => boolean
}

/**
 * The TV page's celebrations: each item that arrives in the feed while the page is open, if it's worth one (see
 * celebrationFor), shown one at a time for its duration.
 */
export function useTvCelebrations({ items, lobby, theme, isReady }: TvCelebrationSources) {
  const queue = useEventQueue<Celebration>((c) => c.durationMs)
  const seen = new Set<string>()
  // Set by the first change seen once the page is ready: that change is the page loading, not news.
  let hasLoaded = false

  watch([items, isReady], ([current, ready]) => {
    const added = current.filter((item) => !seen.has(item.key))
    added.forEach((item) => seen.add(item.key))

    if (!hasLoaded) {
      hasLoaded = ready
      return
    }
    const currentLobby = lobby()
    if (!currentLobby || added.length > MAX_LIVE_BURST) return

    for (const item of added) {
      const celebration = celebrationFor(item, currentLobby, theme)
      if (!celebration) continue
      if (!celebration.isTakeover && queue.waitingCount() >= MAX_WAITING_BANNERS) continue
      queue.enqueue(celebration)
    }
  })

  return { current: queue.current }
}
