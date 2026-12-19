<script setup lang="ts">
import { computed } from 'vue'
import VFeedItem from '@/components/VFeedItem.vue'
import type FeedItem from '@/models/feedItem'

/** How many of the latest items the TV shows: the rest are long off the screen, and a night's feed only grows. */
const SHOWN = 30

/** The lobby's feed on the TV, newest at the top, the way the lobby page draws it. */
const props = defineProps<{ items: FeedItem[] }>()

const latest = computed(() => props.items.slice(-SHOWN).reverse())
</script>

<template>
  <section class="tv-panel tv-feed">
    <header class="panel-title"><span>🚨</span> The Feed</header>
    <div class="list">
      <TransitionGroup name="feed-in">
        <VFeedItem v-for="item in latest" :key="item.key" :item="item" class="item" />
      </TransitionGroup>
      <p v-if="!latest.length" class="empty">Goals, drinks and picks show up here.</p>
    </div>
  </section>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.list {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  padding: 0.6em;
  overflow: hidden;
  flex: 1 1 auto;
  min-height: 0;
  // The feed's items are drawn for a phone: scale them up for a TV across the room.
  zoom: 1.15;
}

@media (min-width: 1700px) {
  .list {
    zoom: 1.45;
  }
}

@media (min-width: 2500px) {
  .list {
    zoom: 2.1;
  }
}

.item {
  flex: none;
}

.empty {
  margin: 1em;
  color: map-get($custom-colors, 'stone-400');
  text-align: center;
}

.feed-in-enter-active {
  transition:
    transform 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3),
    opacity 0.6s;
}

.feed-in-enter-from {
  transform: translateX(-30%) scale(0.9);
  opacity: 0;
}

.feed-in-move {
  transition: transform 0.6s ease;
}

.feed-in-leave-active {
  display: none;
}
</style>
