import { ref, watch } from 'vue'
import { readFeedFilters, type FeedFilters } from '@/helpers/feedFilters'

const STORAGE_KEY = 'feedSettings'
/** Where the old settings page kept its switches; read once, so what someone turned off stays off. */
const LEGACY_STORAGE_KEY = 'feedFilters'

/** The feed's settings, remembered on this device. Storage that's blocked (private mode) just isn't remembered. */
export function useFeedFilters() {
  const filters = ref<FeedFilters>(readFeedFilters(load(STORAGE_KEY), load(LEGACY_STORAGE_KEY)))

  watch(filters, (value) => save(value), { deep: true })

  return { filters }
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function save(filters: FeedFilters) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
  } catch {
    // Not remembered.
  }
}
