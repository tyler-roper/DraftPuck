interface Message {
  id: string
  lobbyMemberId: string
  message: string
  sent: Date
  /** What the message quotes, if anything. */
  quote?: MessageQuote | null
}

/**
 * What a chat message quotes: an item from the feed (a lobby event, or a game's play) or another message (a reply).
 * A reference: the client draws the quoted item from its own feed and chat.
 */
interface MessageQuote {
  lobbyEventId?: string | null
  gameId?: number | null
  playId?: number | null
  messageId?: string | null
}
