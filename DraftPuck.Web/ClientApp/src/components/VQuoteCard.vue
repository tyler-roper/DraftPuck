<script setup lang="ts">
import type { QuoteCard } from '@/helpers/chatQuotes'

/** Something quoted in chat (a feed item, or a message being replied to): above a message, or above the chat box. */
defineProps<{
  /** What to show, or undefined when it's gone (a goal called back, a deleted message). */
  card?: QuoteCard
  /** What to say when it's gone. */
  missing: string
  /** Where tapping it goes ("Show in the feed"). */
  openLabel?: string
  /** Writing: the quote can be taken off the message. */
  removable?: boolean
}>()
const emit = defineEmits<{ open: []; remove: [] }>()
</script>

<template>
  <div class="quote-card" :class="{ gone: !card }" :style="card ? { '--accent': card.accent } : {}">
    <button v-if="card" type="button" class="body" :title="openLabel" @click="emit('open')">
      <span class="title">{{ card.title }}</span>
      <!-- Escaped already: feed text is built from escaped names, and message text is escaped by the card's helper. -->
      <span class="text" v-html="card.html"></span>
    </button>
    <span v-else class="body">{{ missing }}</span>
    <button v-if="removable" type="button" class="remove" aria-label="Don't quote it" @click="emit('remove')">✕</button>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.quote-card {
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
