<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { format } from 'date-fns'
import VQuoteCard from '@/components/VQuoteCard.vue'
import type MessageViewModel from '@/models/messageViewModel'
import type SystemMessageViewModel from '@/models/systemMessageViewModel'
import type FeedItem from '@/models/feedItem'
import { feedQuoteCard, messageQuoteCard, quoteTarget, type QuoteCard } from '@/helpers/chatQuotes'

/** How many of the latest messages the TV keeps on the page. */
const SHOWN = 40

/** The lobby's chat on the TV, read-only, newest at the bottom. New messages pop in. */
const props = defineProps<{
  messages: (MessageViewModel | SystemMessageViewModel)[]
  /** The feed, by key: quotes in messages are drawn from it. */
  feedItems: Map<string, FeedItem>
}>()

const memberMessages = computed(() => props.messages.filter((m): m is MessageViewModel => !m.isSystem))
const latest = computed(() => memberMessages.value.slice(-SHOWN))
const byId = computed(() => new Map(memberMessages.value.flatMap((m) => (m.id ? [[m.id, m] as const] : []))))

function quoteCardFor(quoted: MessageQuote): QuoteCard | undefined {
  const target = quoteTarget(quoted)
  if (!target) return undefined
  if ('messageId' in target) {
    const original = byId.value.get(target.messageId)
    return original ? messageQuoteCard(original, undefined) : undefined
  }
  const item = props.feedItems.get(target.feedKey)
  return item ? feedQuoteCard(item) : undefined
}

const list = ref<HTMLElement>()
watch(
  () => latest.value.length && latest.value[latest.value.length - 1],
  async () => {
    await nextTick()
    list.value?.scrollTo({ top: list.value.scrollHeight, behavior: 'smooth' })
  },
  { immediate: true }
)
</script>

<template>
  <section class="tv-panel tv-chat">
    <header class="panel-title"><span>💬</span> Chat</header>
    <div ref="list" class="list">
      <TransitionGroup name="pop">
        <div v-for="message in latest" :key="message.id ?? `${message.lobbyMemberId}-${message.sent.getTime()}`" class="message">
          <div class="head">
            <span class="name">{{ message.lobbyMemberName }}</span>
            <span class="time">{{ format(message.sent, 'p') }}</span>
          </div>
          <VQuoteCard
            v-if="message.quote"
            class="quote"
            :card="quoteCardFor(message.quote)"
            :missing="message.quote.messageId ? 'That message is gone' : 'No longer in the feed'"
          />
          <div class="text">{{ message.message }}</div>
        </div>
      </TransitionGroup>
      <p v-if="!latest.length" class="empty">Nothing yet. Chat from your phone and it shows up here.</p>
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
}

// Pushes the messages to the bottom while there are few of them.
.list > :first-child {
  margin-top: auto;
}

.message {
  flex: none;
  padding: 0.45em 0.7em;
  border-radius: 0.7em;
  background: rgba(41, 37, 36, 0.92);
}

.head {
  display: flex;
  align-items: baseline;
  gap: 0.5em;
}

.name {
  font-weight: 800;
  color: map-get($custom-colors, 'primary');
}

.time {
  margin-left: auto;
  font-size: 0.7em;
  color: map-get($custom-colors, 'stone-500');
}

.text {
  font-size: 1.15em;
  line-height: 1.3;
  overflow-wrap: anywhere;
  // A new message glows as it arrives.
  animation: shine 2.5s ease-out;
}

.quote {
  margin: 0.25em 0;
  pointer-events: none;
}

.empty {
  margin: auto 1em 1em;
  color: map-get($custom-colors, 'stone-400');
  text-align: center;
}

.pop-enter-active {
  transition:
    transform 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.4),
    opacity 0.4s;
}

.pop-enter-from {
  transform: scale(0.6) translateY(1em);
  opacity: 0;
}

.pop-leave-active {
  display: none;
}

@keyframes shine {
  0% {
    color: map-get($custom-colors, 'primary');
  }
  100% {
    color: inherit;
  }
}
</style>
