<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import VFeedList from '@/components/VFeedList.vue'
import VFeedSettings from '@/components/VFeedSettings.vue'
import VDrinkTimeline from '@/components/VDrinkTimeline.vue'
import { useFeedFilters } from '@/composables/useFeedFilters'
import { defaultFeedFilters, feedContextFor, filterFeedItems } from '@/helpers/feedFilters'
import { storeToRefs } from 'pinia'
import { useLobbyStore } from '@/stores/lobby'
import type FeedItem from '@/models/feedItem'

type View = 'feed' | 'list' | 'settings'

const props = withDefaults(
  defineProps<{
    items: FeedItem[]
  }>(),
  {
    items: () => []
  }
)

const emit = defineEmits<{
  // Quote this item in chat.
  quote: [item: FeedItem]
}>()

const currentView = ref<View>('feed')
const feedRoot = ref<HTMLDivElement>()
const feedList = ref<InstanceType<typeof VFeedList>>()
const { filters } = useFeedFilters()
const { lobby, currentMember } = storeToRefs(useLobbyStore())
// The lobby, as the filters need it: its games, who you are (for "Mine") and who's been picked (for "Picked").
const feedContext = computed(() => feedContextFor(lobby.value ?? { gameIds: [], members: [] }, currentMember.value?.id))
const filteredItems = computed(() => filterFeedItems(props.items, filters.value, feedContext.value))
// The whole feed, for the settings' count of what's hidden.
const allItemCount = computed(() => filterFeedItems(props.items, defaultFeedFilters(), feedContext.value).length)

function scrollToTop() {
  feedRoot.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

/**
 * Scrolls to an item (one quoted in chat) and flashes it. False if the feed doesn't show it: it's gone, or a filter in
 * the feed's settings hides it.
 */
async function reveal(key: string): Promise<boolean> {
  currentView.value = 'feed'
  await nextTick()
  feedList.value?.uncover(key)
  await nextTick()

  const row = feedRoot.value?.querySelector<HTMLElement>(`[data-feed-key="${CSS.escape(key)}"]`)
  if (!row) return false
  row.scrollIntoView({ behavior: 'smooth', block: 'center' })
  row.classList.remove('flash')
  void row.offsetWidth // restart the animation if it's still running
  row.classList.add('flash')
  window.setTimeout(() => row.classList.remove('flash'), 1600)
  return true
}

defineExpose({ reveal })
</script>
<template>
  <div ref="feedRoot" style="overflow-y: scroll; background: #13100e" class="text-stone-800 d-flex flex-column">
    <div class="bg-stone-900 text-stone-0 py-1 px-3 ls-2 shadow d-flex align-items-center" style="z-index: 2; position: sticky; top: 0">
      <div class="fs-5 me-2">🚨</div>
      <div>
        <span class="d-block mb-n2">The</span>
        <span class="fs-6 fw-bold d-block text-uppercase">Feed</span>
      </div>
      <div class="ms-auto d-flex">
        <a
          role="button"
          v-if="currentView !== 'feed'"
          @click="currentView = 'feed'"
          class="fs-6 p-3 text-stone-400 d-block m-n3 fw-bold text-uppercase"
          style="text-decoration: none !important"
          >Back To Feed</a
        >
        <template v-else>
          <a role="button" @click="currentView = 'list'" class="p-3 text-stone-400 d-block my-n3 mx-3" style="text-decoration: none !important"
            ><span class="fw-bold text-uppercase">Timeline</span></a
          >
          <a role="button" @click="currentView = 'settings'" class="p-3 text-stone-400 d-block m-n3" style="text-decoration: none !important">
            <span class="fw-bold text-uppercase">Settings</span>
          </a>
        </template>
      </div>
    </div>

    <div class="d-flex flex-column-reverse flex-grow-1" style="justify-content: flex-end">
      <VFeedSettings
        v-if="currentView === 'settings'"
        v-model="filters"
        :shown-count="filteredItems.length"
        :total-count="allItemCount"
        class="flex-grow-1"
      />
      <VDrinkTimeline v-else-if="currentView === 'list'" />
      <VFeedList v-else ref="feedList" :items="filteredItems" @focused="scrollToTop" @quote="(item) => emit('quote', item)" />
    </div>
  </div>
</template>
