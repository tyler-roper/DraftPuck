interface Message {
  id: string
  lobbyMemberId: string
  message: string
  sent: Date
  /** The feed item the message quotes, if any. */
  quote?: QuotedFeedItem | null
}

/** A feed item quoted in a chat message: a lobby event, or a game's play. The client draws it from its feed. */
interface QuotedFeedItem {
  lobbyEventId?: string | null
  gameId?: number | null
  playId?: number | null
}
