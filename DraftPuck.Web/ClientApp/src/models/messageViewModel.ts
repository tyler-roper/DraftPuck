export default class MessageViewModel {
  id?: string
  lobbyMemberName: string
  lobbyMemberId: string
  lobbyMemberUserId: string
  message: string
  sent: Date
  /** The feed item the message quotes, if any. */
  quote?: QuotedFeedItem
  isSystem: boolean = false

  constructor(lobbyMember: LobbyMember, message: Message) {
    this.lobbyMemberName = lobbyMember.name
    this.lobbyMemberId = lobbyMember.id
    this.lobbyMemberUserId = lobbyMember.userId
    this.message = message.message
    this.sent = message.sent
    this.id = message.id
    this.quote = message.quote ?? undefined
  }
}
