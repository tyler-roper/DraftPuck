interface Player {
  id: number
  teamId: number
  firstName: string
  lastName: string
  number: number
  position: string
  gamesPlayed: number
  goals: number
  assists: number
  points: number
  headshot: string
  // Whether members (and bots) can pick this player, per the server: skaters only, never goalies.
  isPickable: boolean
}
