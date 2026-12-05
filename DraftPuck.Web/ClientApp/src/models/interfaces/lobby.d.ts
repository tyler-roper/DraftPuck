interface Lobby {
  id: string
  joinCode: string
  status: number
  picksPerTeam: number
  created: Date
  isBotAutoPickingEnabled: boolean
  createdBy: string
  gameIds: Array<number>
  members: Array<LobbyMember>
  // People no longer in the lobby (removed, left, or merged away), by name only: the feed still mentions them.
  formerMembers: Array<{ id: string; name: string }>
  isActive: boolean
  // Whether the current user can remove any pick at any time (host or site admin), per the server.
  canManageAllPicks: boolean
}
