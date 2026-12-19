/** A live lobby as a screen watching it sees it (the TV page): the lobby with its chat, and its feed's events. */
interface WatchedLobby {
  lobby: Lobby
  /** Oldest first. Empty once the lobby has ended (it's only results then). */
  events: Array<LobbyEvent>
}
