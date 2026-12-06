<script setup lang="ts">
import type MessageViewModel from '@/models/messageViewModel'
import { addSeconds, format, parseISO } from 'date-fns'
import { useLobbyStore } from '@/stores/lobby'
import { storeToRefs } from 'pinia'
import { ref, watch, nextTick, onMounted, onBeforeUnmount, computed } from 'vue'
import type SystemMessageViewModel from '@/models/systemMessageViewModel'
import VMentionSuggest from '@/components/VMentionSuggest.vue'
import { escapeHtml } from '@/helpers/htmlHelpers'
import { applyMention, findMentionQuery, matchMentions, mentionRegExp, type MentionQuery } from '@/helpers/chatHelpers'
import { feedQuoteCard, isReplyTo, messageQuoteCard, quoteForDraft, quoteTarget, type DraftQuote, type QuoteCard } from '@/helpers/chatQuotes'
import type FeedItem from '@/models/feedItem'
import VQuoteCard from '@/components/VQuoteCard.vue'
import VSwipeRow from '@/components/VSwipeRow.vue'
import VIcon from '@/components/VIcon.vue'

//const
const SECONDS_BETWEEN_MESSAGES = 3

//props
const props = withDefaults(
  defineProps<{
    messages: (MessageViewModel | SystemMessageViewModel)[]
    /** The feed, by key: quotes in messages are drawn from it. */
    feedItems?: Map<string, FeedItem>
  }>(),
  {
    messages: () => [],
    feedItems: () => new Map()
  }
)

/** What the message being written quotes: a feed item (set from the feed), or a message it replies to. */
const quote = defineModel<DraftQuote>('quote')

//emitters
const emit = defineEmits<{
  command: [command: string, ...args: string[]]
  // Show this feed item (a quote was tapped).
  showFeedItem: [key: string]
}>()

const MISSING_FROM_FEED = 'No longer in the feed'
const MISSING_FROM_CHAT = 'That message is gone'

/** Every member's messages by ID, to draw replies from. */
const messagesById = computed(
  () =>
    new Map(props.messages.flatMap((m) => (!m.isSystem && (m as MessageViewModel).id ? [[(m as MessageViewModel).id!, m as MessageViewModel]] : [])))
)

/** What a message's quote shows, from the feed and chat as they are now; undefined if what it quoted is gone. */
function quoteCardFor(quoted: MessageQuote): QuoteCard | undefined {
  const target = quoteTarget(quoted)
  if (!target) return undefined
  if ('messageId' in target) {
    const original = messagesById.value.get(target.messageId)
    return original ? messageQuoteCard(original, currentUserId.value) : undefined
  }
  const item = props.feedItems.get(target.feedKey)
  return item ? feedQuoteCard(item) : undefined
}

/** Tapping a quote: a message scrolls the chat to it, a feed item shows it in the feed. */
function openQuote(quoted: MessageQuote) {
  const target = quoteTarget(quoted)
  if (!target) return
  if ('messageId' in target) revealMessage(target.messageId)
  else emit('showFeedItem', target.feedKey)
}

/** The chat box's quote card: the item, or "Replying to Sam". */
const draftCard = computed(() => {
  if (!quote.value) return undefined
  return quote.value.feedItem ? feedQuoteCard(quote.value.feedItem) : messageQuoteCard(quote.value.message, currentUserId.value, true)
})

/** Starts a reply to a message (swiped, or its reply button). */
async function replyTo(message: MessageViewModel) {
  quote.value = { message }
  await focusInput()
}

/** Whether a message is a reply to you: it gets the mention highlight. */
function repliesToMe(message: MessageViewModel | SystemMessageViewModel) {
  const me = lobby.value?.members.find((m) => m.userId === currentUserId.value)
  return !message.isSystem && !!me && isReplyTo(message as MessageViewModel, me)
}

/** Scrolls to a message (a quoted one, tapped) and flashes it. */
function revealMessage(messageId: string) {
  const row = messagesContainer.value?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`)
  if (!row) return
  row.scrollIntoView({ behavior: 'smooth', block: 'center' })
  row.classList.remove('flash')
  void row.offsetWidth // restart the animation if it's still running
  row.classList.add('flash')
  window.setTimeout(() => row.classList.remove('flash'), 1600)
}

//data
const lobbyStore = useLobbyStore()
const { currentUserId, isLobbyAdmin, lobby } = storeToRefs(lobbyStore)
const { sendMessage: storeSendMessage } = lobbyStore
const messageInput = ref<HTMLTextAreaElement | null>(null)
const messagesContainer = ref<HTMLDivElement | null>(null)
const message = ref('')
const error = ref<string>()
const lastSentMessage = ref(new Date(-1))
const isLockedToBottom = ref(true)
const errorTimer = ref<number>()
// Mentions: who an "@..." being typed at the cursor could be for (other people in the lobby, not bots).
const mention = ref<MentionQuery>()
const mentionIndex = ref(0)
const dismissedMentionAt = ref<number>()
const mentionables = computed(() => lobby.value?.members.filter((lm) => lm.userId !== currentUserId.value && !lm.isBot && !lm.isRemoved) ?? [])
const mentionMatches = computed(() => (mention.value ? matchMentions(mentionables.value, mention.value.query) : []))
const isMentionOpen = computed(() => mentionMatches.value.length > 0 && mention.value?.start !== dismissedMentionAt.value)

/** Re-reads the mention at the cursor (after typing, clicking or moving the cursor). */
function updateMention() {
  const input = messageInput.value
  const found = input ? findMentionQuery(message.value, input.selectionStart ?? message.value.length) : undefined
  if (found?.start !== mention.value?.start || found?.query !== mention.value?.query) mentionIndex.value = 0
  if (found?.start !== dismissedMentionAt.value) dismissedMentionAt.value = undefined
  mention.value = found
}

async function pickMention(member: LobbyMember) {
  const input = messageInput.value
  if (!mention.value || !input) return
  const applied = applyMention(message.value, mention.value, input.selectionStart ?? message.value.length, member.name)
  message.value = applied.text
  mention.value = undefined
  await nextTick()
  input.focus()
  input.setSelectionRange(applied.cursor, applied.cursor)
  resizeMessageInput()
}

/** Arrow keys, Enter/Tab and Escape drive the suggestions while they're open. */
function onMentionKeydown(e: KeyboardEvent) {
  if (!isMentionOpen.value) return
  const count = mentionMatches.value.length
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    mentionIndex.value = (mentionIndex.value + (e.key === 'ArrowDown' ? 1 : count - 1)) % count
  } else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
    e.preventDefault()
    e.stopImmediatePropagation()
    pickMention(mentionMatches.value[mentionIndex.value])
  } else if (e.key === 'Escape') {
    e.preventDefault()
    dismissedMentionAt.value = mention.value?.start
  }
}

/** Escape takes the quote off the message being written (once any mention suggestions are closed). */
function onEscapeKeydown() {
  if (!isMentionOpen.value) quote.value = undefined
}

//hooks/methods
onMounted(async () => {
  focus()

  if (!messagesContainer.value) return
  messagesContainer.value.addEventListener('scroll', onChatScroll)

  // The list shrinks when the keyboard opens: keep the newest messages in view instead of the oldest.
  resizeObserver = new ResizeObserver(() => {
    if (isLockedToBottom.value) scrollToBottom()
  })
  resizeObserver.observe(messagesContainer.value)
})

let resizeObserver: ResizeObserver | undefined
onBeforeUnmount(() => resizeObserver?.disconnect())

function processCommand(message: string) {
  const messageParts = message.split('/')
  if (messageParts.length <= 1) return

  const commandParts = messageParts[1].split(' ')
  const command = commandParts[0]
  const args = commandParts.slice(1)

  emit('command', command, ...args)
}

function formatAsTime(date: Date | string) {
  date = typeof date === 'string' ? parseISO(date) : date
  return format(date, 'p')
}

function isCurrentMember(message: MessageViewModel | SystemMessageViewModel) {
  if (message.isSystem) return false
  return (message as MessageViewModel).lobbyMemberUserId === currentUserId.value
}

async function resizeMessageInput() {
  if (!messageInput.value) return
  messageInput.value.style.height = 0 + 'px'
  messageInput.value.style.height = messageInput.value?.scrollHeight + 'px'
}

function onMessageInput() {
  resizeMessageInput()
  updateMention()
}

function onEnterKeydown(e: KeyboardEvent) {
  if (isMentionOpen.value) return
  if (e.shiftKey) return
  sendMessage(e)
}

async function sendMessage(e: Event, isSystem: boolean = false) {
  e.preventDefault()
  const originalMessage = message.value
  const isCommand = originalMessage.startsWith('/')

  if (isCommand) {
    try {
      processCommand(message.value)
    } catch (e) {
      if (typeof e === 'string') error.value = e
      return
    }
  }

  const wait = Math.ceil((Number(addSeconds(lastSentMessage.value, SECONDS_BETWEEN_MESSAGES)) - Number(new Date())) / 1000)

  window.clearTimeout(errorTimer.value)
  errorTimer.value = window.setTimeout(() => (error.value = ''), wait * 1000)

  if (wait > 0 && !isLobbyAdmin.value && !isSystem) return (error.value = `Wait ${wait} seconds.`)
  if (message.value.length > 400 && !isSystem) return (error.value = 'Message exceeds 400 characters.')
  if (!message.value.trim().length) return (error.value = 'Invalid message.')

  const originalQuote = isCommand ? undefined : quote.value
  message.value = ''
  if (originalQuote) quote.value = undefined
  await nextTick()
  resizeMessageInput()

  try {
    if (!isCommand) {
      await storeSendMessage(originalMessage.trim(), originalQuote ? quoteForDraft(originalQuote) : undefined)
      lastSentMessage.value = new Date()
    }
    error.value = ''
  } catch {
    message.value = originalMessage
    quote.value ??= originalQuote
    await nextTick()
    resizeMessageInput()
  }
}

function highlightMentions(message: string) {
  message = escapeHtml(message)
  if (!lobby.value) return message

  const currentLobbyMember = lobby.value.members.find((lm) => lm.userId === currentUserId.value)
  if (!currentLobbyMember) return message
  // The message has already been HTML-escaped, so match the escaped form of each name.
  const updatedMessage = message.replace(mentionRegExp(escapeHtml(currentLobbyMember.name), 'ig'), '$1<span class="mention">$2</span>$3')
  const otherLobbyMembers = lobby.value.members.filter((lm) => lm.userId !== currentUserId.value && !lm.isBot && !lm.isRemoved)
  return otherLobbyMembers.reduce(
    (finalMessage, lobbyMember) => finalMessage.replace(mentionRegExp(escapeHtml(lobbyMember.name), 'ig'), '$1<b>$2</b>$3'),
    updatedMessage
  )
}

function onChatScroll() {
  if (!messagesContainer.value) return

  const height = messagesContainer.value.getBoundingClientRect().height
  const scrollTop = messagesContainer.value.scrollTop
  const scrollHeight = messagesContainer.value.scrollHeight
  const amountScrolled = scrollHeight - scrollTop - height

  if (isLockedToBottom.value && Math.abs(amountScrolled) > 100) isLockedToBottom.value = false
  else if (!isLockedToBottom.value && Math.abs(amountScrolled) < 25) isLockedToBottom.value = true
}

async function scrollToBottom() {
  if (!messagesContainer.value) return
  await nextTick()
  messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
}

async function focus() {
  //messageInput.value?.focus()
  scrollToBottom()
}

//watchers
watch(
  () => props.messages,
  async () => {
    if (isLockedToBottom.value) scrollToBottom()
  }
)

/** Puts the cursor in the chat box (when quoting: the next thing is to say something about it). */
async function focusInput() {
  await nextTick()
  messageInput.value?.focus()
  scrollToBottom()
}

//expose
defineExpose({ focus, focusInput })
</script>

<template>
  <div style="overflow-y: scroll" class="chat d-flex flex-column">
    <div class="chat-header py-2 px-3 ls-2 d-flex align-items-center" style="z-index: 2; position: sticky; top: 0">
      <div class="fs-6 me-2">💬</div>
      <div>
        <div class="text-decoration-none d-flex align-items-center">
          <span class="fw-bold fs-6 text-uppercase">Chat</span>
        </div>
      </div>
    </div>
    <div ref="messagesContainer" class="flex-grow-1 flex-shrink-1 overflow-auto">
      <!-- Swipe a message left (or use its reply button) to reply to it. -->
      <VSwipeRow
        v-for="(message, idx) in messages"
        :key="(message as MessageViewModel).id ?? `system-${idx}`"
        :enabled="!message.isSystem && !!(message as MessageViewModel).id"
        :data-message-id="(message as MessageViewModel).id"
        @swipe="replyTo(message as MessageViewModel)"
      >
        <div class="message" :class="{ 'is-current-member': isCurrentMember(message), 'replies-to-me': repliesToMe(message) }">
          <span class="text-nowrap">
            <span class="time small">{{ formatAsTime(message.sent) }}</span>
            <span class="name fw-bold ms-2" v-if="!message.isSystem">{{ (message as MessageViewModel).lobbyMemberName }}:</span>
          </span>
          <button
            v-if="!message.isSystem && (message as MessageViewModel).id"
            type="button"
            class="reply-button"
            title="Reply"
            aria-label="Reply"
            @click="replyTo(message as MessageViewModel)"
          >
            <VIcon icon="quote-right" />
          </button>
          <VQuoteCard
            v-if="!message.isSystem && (message as MessageViewModel).quote"
            class="message-quote"
            :card="quoteCardFor((message as MessageViewModel).quote!)"
            :missing="(message as MessageViewModel).quote!.messageId ? MISSING_FROM_CHAT : MISSING_FROM_FEED"
            :open-label="(message as MessageViewModel).quote!.messageId ? 'Show the message' : 'Show in the feed'"
            @open="openQuote((message as MessageViewModel).quote!)"
          />
          <span
            v-if="!message.isSystem"
            class="text-break"
            :class="{ 'ms-2': !(message as MessageViewModel).quote }"
            v-html="highlightMentions(message.message)"
          ></span>
          <pre v-if="message.isSystem" class="text-break mb-0">{{ message.message }}</pre>
        </div>
      </VSwipeRow>
    </div>
    <form @submit="sendMessage" class="chat-form position-relative">
      <a role="button" v-if="!isLockedToBottom" class="d-block lock-to-bottom btn btn-stone-900" @click="scrollToBottom"
        >Back to bottom <i class="fi fi-rr-arrow-down"></i
      ></a>
      <VMentionSuggest
        v-if="isMentionOpen"
        :members="mentionMatches"
        :query="mention?.query ?? ''"
        :active-index="mentionIndex"
        @pick="pickMention"
        @hover="(i) => (mentionIndex = i)"
      />
      <VQuoteCard
        v-if="quote"
        class="composer-quote"
        :card="draftCard"
        :missing="quote.feedItem ? MISSING_FROM_FEED : MISSING_FROM_CHAT"
        removable
        @remove="quote = undefined"
        @open="quote.feedItem ? emit('showFeedItem', quote.feedItem.key) : revealMessage(quote.message.id!)"
      />
      <textarea
        v-model="message"
        maxlength="500"
        ref="messageInput"
        :placeholder="quote?.feedItem ? 'Say something about it' : quote ? 'Reply' : 'Send a message'"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="isMentionOpen"
        @input="onMessageInput"
        @click="updateMention"
        @keyup="(e) => ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && updateMention()"
        @keydown="onMentionKeydown"
        @keydown.enter="onEnterKeydown"
        @keydown.esc="onEscapeKeydown"
        @focusout="mention = undefined"
      ></textarea>
      <div class="d-flex align-items-center justify-content-end">
        <span class="d-block text-danger me-2 fw-bold">{{ error }}</span>
        <button class="d-block btn btn-primary fw-bold">Send</button>
      </div>
    </form>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

// Dark, like the feed: light text on the page's dark background.
.chat {
  background: #13100e;
}

.chat-header {
  color: white;
  background: map-get($custom-colors, 'stone-900');
  border-bottom: 1px solid map-get($custom-colors, 'stone-800');
}

.message {
  padding: 5px 12px;
  color: map-get($custom-colors, 'stone-200');
  border-left: 3px solid transparent;
}

.message .time {
  color: map-get($custom-colors, 'stone-500');
}

.message .name {
  color: white;
}

.message.is-current-member .name {
  color: #60a5fa;
}

// Opaque, so the swipe's quote icon behind it only shows once it slides.
.message {
  position: relative;
  background: #13100e;
}

// A reply to one of your messages: highlighted like a mention of you.
.message.replies-to-me {
  border-left-color: #ffb100;
  background: color-mix(in srgb, #ffb100 7%, #13100e);
}

// Jumped to from a reply's quote: a brief amber glow.
.flash .message {
  animation: flash 1.6s ease;
}

@keyframes flash {
  0%,
  60% {
    background: color-mix(in srgb, #ffb100 22%, #13100e);
  }
}

// With a mouse: a reply button at the end of the message, shown on hover (or keyboard focus). Phones swipe instead.
.reply-button {
  position: absolute;
  top: 3px;
  right: 6px;
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1;
  color: map-get($custom-colors, 'stone-400');
  background: map-get($custom-colors, 'stone-850');
  opacity: 0;
  transition: opacity 0.15s ease;
}

.message:hover .reply-button,
.reply-button:focus-visible {
  opacity: 1;
}

.reply-button:hover {
  color: white;
  background: map-get($custom-colors, 'stone-700');
}

@media (hover: none) {
  .reply-button {
    display: none;
  }
}

// A quote sits on its own line between the name and the message.
.message-quote {
  margin: 3px 0 2px;
}

.composer-quote {
  margin-bottom: 8px;
}

.chat-form {
  padding: 10px;
  background-color: map-get($custom-colors, 'stone-900');
  border-top: 1px solid map-get($custom-colors, 'stone-800');
}

textarea {
  padding: 10px;
  border: 1px solid map-get($custom-colors, 'stone-700');
  border-radius: 8px;
  width: 100%;
  resize: none;
  overflow-y: hidden;
  height: 39px;
  background-color: map-get($custom-colors, 'stone-850') !important;
  color: white !important;
}

textarea::placeholder {
  color: map-get($custom-colors, 'stone-500');
}

textarea:focus {
  border: 1px solid map-get($custom-colors, 'stone-500') !important;
  outline: none;
}

a.lock-to-bottom {
  display: block;
  position: absolute;
  top: -50px;
  width: 90%;
  left: 50%;
  transform: translateX(-50%);
  opacity: 0.9;
}
</style>

<style lang="scss">
@import '@/assets/scss/custom-colors.scss';
// You, mentioned: amber, like the rest of the app's highlights.
span.mention {
  font-weight: bold;
  color: #1c1917;
  background: #ffb100;
  padding: 0 4px;
  border-radius: 4px;
}
</style>
