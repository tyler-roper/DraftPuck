<script setup lang="ts">
import { computed } from 'vue'
import { format } from 'date-fns'
import type FeedItem from '@/models/feedItem'
import { feedAccentColor } from '@/helpers/feedItemStyles'

/** A feed item quoted in chat: above a message, or above the chat box while writing one. */
const props = defineProps<{
  /** The quoted item, or undefined when it's no longer in the feed (a goal called back, say). */
  item?: FeedItem
  /** Writing: the quote can be taken off the message. */
  removable?: boolean
}>()
const emit = defineEmits<{ open: []; remove: [] }>()

const accent = computed(() => (props.item ? feedAccentColor(props.item) : undefined))
</script>

<template>
  <div class="feed-quote" :class="{ gone: !item }" :style="accent ? { '--accent': accent } : {}">
    <button v-if="item" type="button" class="body" title="Show in the feed" @click="emit('open')">
      <span class="title">{{ item.title }} · {{ format(item.time, 'p') }}</span>
      <!-- Feed text is HTML built from escaped names, as in the feed. -->
      <span class="text" v-html="item.text"></span>
    </button>
    <span v-else class="body">No longer in the feed</span>
    <button v-if="removable" type="button" class="remove" aria-label="Don't quote it" @click="emit('remove')">✕</button>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.feed-quote {
  --accent: #{map-get($custom-colors, 'stone-500')};
  display: flex;
  align-items: stretch;
  max-width: 100%;
  border-left: 3px solid var(--accent);
  border-radius: 4px 8px 8px 4px;
  background: color-mix(in srgb, var(--accent) 12%, map-get($custom-colors, 'stone-850'));
}

.body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 9px 6px;
  border: 0;
  text-align: left;
  color: map-get($custom-colors, 'stone-300');
  background: transparent;
}

.title {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
}

.text {
  font-size: 13px;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.text :deep(strong) {
  color: white;
}

// A drink's message sits on its own line in the feed; here it just runs on.
.text :deep(.fst-italic) {
  display: inline !important; // over Bootstrap's d-block
  color: #fde68a;
}

.gone .body {
  font-size: 12.5px;
  font-style: italic;
  color: map-get($custom-colors, 'stone-500');
}

.remove {
  flex: none;
  padding: 0 10px;
  border: 0;
  font-size: 13px;
  color: map-get($custom-colors, 'stone-400');
  background: transparent;
}

.remove:hover,
.body:hover .title {
  color: white;
}
</style>
