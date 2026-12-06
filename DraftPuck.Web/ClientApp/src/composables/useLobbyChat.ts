import { ref } from 'vue'
import { useLobbyStore } from '@/stores/lobby'
import { parseAllDates } from '@/helpers/dateHelpers'
import { mentionsMember } from '@/helpers/chatHelpers'
import { isReplyTo } from '@/helpers/chatQuotes'

/**
 * Incoming chat messages, and the unread and mention counts shown on the chat tab while the chat isn't open.
 * @param isChatOpen Whether the user can see the chat right now (messages arriving then aren't unread).
 */
export function useLobbyChat(isChatOpen: () => boolean) {
  const store = useLobbyStore()
  const unreadCount = ref(0)
  const unreadMentionCount = ref(0)

  /**
   * Handles a message pushed by the server. It can be your own: one this device sent is already shown (the store knows
   * it by ID), and one you sent from another device (your phone, say) is added here. Neither counts as unread.
   */
  function onMessage(message: Message) {
    const me = store.currentMember

    parseAllDates(message)
    store.addMessageToStore(message)

    if (isChatOpen() || message.lobbyMemberId === me?.id) return
    unreadCount.value++
    // A reply to one of your messages is a mention too.
    if (me && (mentionsMember(message.message, me.name) || isReplyTo(message, me))) unreadMentionCount.value++
  }

  function markRead() {
    unreadCount.value = 0
    unreadMentionCount.value = 0
  }

  return { unreadCount, unreadMentionCount, onMessage, markRead }
}
