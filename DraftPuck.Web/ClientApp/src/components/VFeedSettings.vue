<script setup lang="ts">
import { computed } from 'vue'
import VChoiceList from '@/components/VChoiceList.vue'
import { FEED_SETTINGS, defaultFeedFilters, isDefaultFeed, type FeedChoice, type FeedFilters } from '@/helpers/feedFilters'

/** What the feed shows, one row per kind of item, saved on this device. */
const props = defineProps<{
  /** How many of tonight's items the feed shows with these settings, and how many there are. */
  shownCount: number
  totalCount: number
}>()
const filters = defineModel<FeedFilters>({ required: true })

const GAME_KEYS = ['games', 'goals', 'penalties', 'periods', 'finals', 'challenges']
const gameSettings = FEED_SETTINGS.filter((s) => GAME_KEYS.includes(s.key))
const lobbySettings = FEED_SETTINGS.filter((s) => !GAME_KEYS.includes(s.key))

const hiddenCount = computed(() => props.totalCount - props.shownCount)
const isEverything = computed(() => isDefaultFeed(filters.value))

function update(value: Record<string, FeedChoice>) {
  filters.value = value as FeedFilters
}
</script>

<template>
  <div class="feed-settings">
    <!-- One line whatever it says, and the reset keeps its place when hidden, so toggling never moves the rows. -->
    <div class="status" :class="{ trimmed: hiddenCount > 0 }">
      <span v-if="hiddenCount > 0" class="count"
        >Showing <strong>{{ shownCount }}</strong> of {{ totalCount }} items</span
      >
      <span v-else class="count">Showing all {{ totalCount }} {{ totalCount === 1 ? 'item' : 'items' }}</span>
      <button
        type="button"
        class="reset"
        :class="{ invisible: isEverything }"
        :tabindex="isEverything ? -1 : 0"
        @click="filters = defaultFeedFilters()"
      >
        Show everything
      </button>
    </div>

    <h3 class="group-title">On the ice</h3>
    <VChoiceList :settings="gameSettings" :model-value="filters" id-prefix="feed-games" @update:model-value="update" />

    <h3 class="group-title">In the lobby</h3>
    <VChoiceList :settings="lobbySettings" :model-value="filters" id-prefix="feed-lobby" @update:model-value="update" />

    <p class="note">Goal changes, drinks taken back and announcements always show. Saved on this device.</p>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.feed-settings {
  padding: 12px 10px 24px;
  color: map-get($custom-colors, 'stone-200');
  background: #13100e;
}

// What the settings do right now, and the way back to the whole feed.
.status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  color: map-get($custom-colors, 'stone-400');
  background: map-get($custom-colors, 'stone-900');
}

.count {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status.trimmed {
  color: #fde68a;
  background: color-mix(in srgb, map-get($custom-colors, 'primary') 12%, map-get($custom-colors, 'stone-900'));
}

.status strong {
  color: white;
}

.reset {
  flex: none;
  padding: 4px 10px;
  border: 0;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  color: map-get($custom-colors, 'stone-1000');
  background: map-get($custom-colors, 'primary');
}

.group-title {
  margin: 16px 4px 8px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
}

.note {
  margin: 14px 4px 0;
  font-size: 12px;
  color: map-get($custom-colors, 'stone-500');
}
</style>
