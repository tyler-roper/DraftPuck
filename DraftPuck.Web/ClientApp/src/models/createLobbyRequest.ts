export default class CreateLobbyRequest {
  name: string
  picksPerTeam: number
  isBotAutoPickingEnabled: boolean
  bots: Array<Bot>
  gameIds: Array<number>
  /** Admins only: the lobby's code, instead of a random one. */
  joinCode?: string

  constructor(name: string, picksPerTeam: number, isBotAutoPickingEnabled: boolean, bots: Array<Bot>, gameIds: Array<number>, joinCode?: string) {
    this.name = name
    this.picksPerTeam = picksPerTeam
    this.isBotAutoPickingEnabled = isBotAutoPickingEnabled
    this.bots = bots
    this.gameIds = gameIds
    this.joinCode = joinCode
  }
}
