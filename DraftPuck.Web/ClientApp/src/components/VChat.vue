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
import { quoteOf, quotedFeedKey } from '@/helpers/feedHelpers'
import type FeedItem from '@/models/feedItem'
import VFeedQuote from '@/components/VFeedQuote.vue'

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

/** The feed item the message being written quotes. */
const quote = defineModel<FeedItem>('quote')

//emitters
const emit = defineEmits<{
  command: [command: string, ...args: string[]]
  // Show this feed item (a quote was tapped).
  showFeedItem: [key: string]
}>()

/** A message's quoted item, from the feed as it is now; undefined if it's gone from the feed. */
function quotedItem(quoted: QuotedFeedItem) {
  const key = quotedFeedKey(quoted)
  return key ? props.feedItems.get(key) : undefined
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
      await storeSendMessage(originalMessage.trim(), originalQuote ? quoteOf(originalQuote) : undefined)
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
      <div class="message" v-for="(message, idx) in messages" :key="idx" :class="{ 'is-current-member': isCurrentMember(message) }">
        <span class="text-nowrap">
          <span class="time small">{{ formatAsTime(message.sent) }}</span>
          <span class="name fw-bold ms-2" v-if="!message.isSystem">{{ (message as MessageViewModel).lobbyMemberName }}:</span>
        </span>
        <VFeedQuote
          v-if="!message.isSystem && (message as MessageViewModel).quote"
          class="message-quote"
          :item="quotedItem((message as MessageViewModel).quote!)"
          @open="emit('showFeedItem', quotedFeedKey((message as MessageViewModel).quote!)!)"
        />
        <span
          v-if="!message.isSystem"
          class="text-break"
          :class="{ 'ms-2': !(message as MessageViewModel).quote }"
          v-html="highlightMentions(message.message)"
        ></span>
        <pre v-if="message.isSystem" class="text-break mb-0">{{ message.message }}</pre>
      </div>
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
      <VFeedQuote v-if="quote" class="composer-quote" :item="quote" removable @remove="quote = undefined" @open="emit('showFeedItem', quote.key)" />
      <textarea
        v-model="message"
        maxlength="500"
        ref="messageInput"
        :placeholder="quote ? 'Say something about it' : 'Send a message'"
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
