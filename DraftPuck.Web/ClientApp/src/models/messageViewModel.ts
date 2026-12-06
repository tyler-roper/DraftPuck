export default class MessageViewModel {
  id?: string
  lobbyMemberName: string
  lobbyMemberId: string
  lobbyMemberUserId: string
  message: string
  sent: Date
  /** What the message quotes, if anything. */
  quote?: MessageQuote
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
