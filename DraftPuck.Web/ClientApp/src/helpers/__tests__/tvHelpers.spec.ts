import { describe, expect, it } from 'vitest'
import { celebrationFor, drinksToGive, goalGivers, joinNames, snowflakes, tvStandings, tvTheme } from '@/helpers/tvHelpers'
import FeedItem from '@/models/feedItem'
import LobbyEventType from '@/enums/lobbyEventType'
import PlayType from '@/enums/playType'
import PeriodType from '@/enums/periodType'

const LOBBY_GAME = 10
const OTHER_GAME = 20
const MCDAVID = 97

function play(id: number, type: PlayType, extra: Partial<Play> = {}): Play {
  return {
    id,
    type,
    dateTime: new Date('2026-12-19T01:00:00Z'),
    period: 2,
    periodType: PeriodType.Regulation,
    timeInPeriod: '05:00',
    timeRemainingInPeriod: '15:00',
    primaryPlayerId: null,
    primaryTeamId: null,
    homeScore: 0,
    awayScore: 0,
    penalty: null,
    ...extra
  }
}

function game(id: number, plays: Play[] = []): Game {
  return {
    id,
    plays,
    homeTeam: { id: 22, abbreviation: 'EDM', score: 1, roster: [] },
    awayTeam: { id: 20, abbreviation: 'CGY', score: 0, roster: [] },
    playerSummaries: [{ id: MCDAVID, teamId: 22, firstName: 'Connor', lastName: 'McDavid', number: 97, position: 'C' }]
  } as unknown as Game
}

const goal = (id: number, extra: Partial<Play> = {}) =>
  play(id, PlayType.Goal, { primaryPlayerId: MCDAVID, primaryTeamId: 22, homeScore: 1, ...extra })

function drink(eventId: number, recipientLobbyMemberId: string | null = null): Drink {
  return { id: `d${eventId}${recipientLobbyMemberId}`, eventId, recipientLobbyMemberId, message: null } as unknown as Drink
}

function pick(id: string, playerId: number, drinks: Drink[] = [], extra: Partial<LobbyMemberPick> = {}): LobbyMemberPick {
  return { id, playerId, gameId: LOBBY_GAME, teamId: 22, drinks, isActive: true, ...extra } as LobbyMemberPick
}

function member(id: string, name: string, picks: LobbyMemberPick[] = []): LobbyMember {
  return { id, name, picks, messages: [] } as unknown as LobbyMember
}

function lobby(members: LobbyMember[]): Lobby {
  return { gameIds: [LOBBY_GAME], members, formerMembers: [] } as unknown as Lobby
}

function lobbyEvent(type: LobbyEventType, extra: Partial<LobbyEvent> = {}): LobbyEvent {
  return { id: 'e1', timeUtc: new Date(), title: 'Title', text: 'Text', lobbyEventType: type, ...extra } as LobbyEvent
}

const goalItem = (gameId: number, p: Play) =>
  FeedItem.fromPlay(gameId, { away: game(gameId).awayTeam, home: game(gameId).homeTeam }, p, game(gameId).playerSummaries)

describe('tvTheme', () => {
  it('is Christmas through the season, and plain the rest of the year', () => {
    expect(tvTheme(undefined, new Date(2026, 11, 1))).toBe('christmas')
    expect(tvTheme(undefined, new Date(2027, 0, 6))).toBe('christmas')
    expect(tvTheme(undefined, new Date(2027, 0, 7))).toBe('plain')
    expect(tvTheme(undefined, new Date(2026, 10, 30))).toBe('plain')
  })

  it('follows the theme asked for, and ignores anything else', () => {
    expect(tvTheme('plain', new Date(2026, 11, 24))).toBe('plain')
    expect(tvTheme('christmas', new Date(2026, 6, 4))).toBe('christmas')
    expect(tvTheme('halloween', new Date(2026, 6, 4))).toBe('plain')
  })
})

describe('tvStandings', () => {
  it("gives each member's drinks, tonight's active picks and their goals, most given first", () => {
    const tyler = member('t', 'Tyler', [pick('p1', MCDAVID, [drink(1, 'm'), drink(2)]), pick('p2', 5, [], { isActive: false })])
    const mitch = member('m', 'Mitch')
    const games = [game(LOBBY_GAME, [goal(1), goal(2), goal(3, { periodType: PeriodType.Shootout })])]

    const [first, second] = tvStandings(lobby([mitch, tyler]), games)

    expect(first.member.name).toBe('Tyler')
    expect(first).toMatchObject({ given: 1, taken: 0, toGive: 1 })
    expect(first).toMatchObject({ picks: 1, goals: 2 })
    expect(second).toMatchObject({ given: 0, taken: 1, toGive: 0, picks: 0, goals: 0 })
  })

  it("draws a signed-up player's row on their banner, and a guest's on none", () => {
    const banner = { id: 'b', imagePath: '/banners/fire.png', uniqueIdentifier: 'fire', achievementId: null }
    const player = { ...member('t', 'Tyler'), isGuest: false, banner }
    const guest = { ...member('g', 'Guest'), isGuest: true, banner }

    const rows = tvStandings(lobby([player, guest]), [])

    expect(rows.find((r) => r.member.id === 't')!.bannerUrl).toBe('/banners/fire.png')
    expect(rows.find((r) => r.member.id === 'g')!.bannerUrl).toBeUndefined()
  })

  it("counts a pick whose game isn't loaded, with no goals yet", () => {
    const [standing] = tvStandings(lobby([member('t', 'Tyler', [pick('p1', MCDAVID)])]), [])
    expect(standing).toMatchObject({ picks: 1, goals: 0 })
  })
})

describe('celebrationFor', () => {
  const l = lobby([member('t', 'Tyler'), member('m', 'Mitch')])

  it("takes over the screen for a goal in the lobby's games, and only banners one in another game", () => {
    const ours = celebrationFor(goalItem(LOBBY_GAME, goal(1)), l, 'plain')!
    expect(ours).toMatchObject({ kind: 'goal', isTakeover: true, title: 'GOAL!', goal: { gameId: LOBBY_GAME, playId: 1, playerId: MCDAVID } })
    expect(ours.text).toContain('McDavid')

    expect(celebrationFor(goalItem(OTHER_GAME, goal(1)), l, 'plain')).toMatchObject({ kind: 'goal', isTakeover: false })
  })

  it('celebrates a drink handed out, with what the giver said, in the Christmas spirit when it is Christmas', () => {
    const giver = member('t', 'Tyler', [pick('p1', MCDAVID, [{ ...drink(1, 'm'), message: 'Merry <Christmas>' }])])
    const event = lobbyEvent(LobbyEventType.DrinkAssigned, { lobbyMemberId: 't', lobbyMember2Id: 'm', gameEventId: 1 })

    const plain = celebrationFor(FeedItem.fromLobbyEvent(event), lobby([giver, member('m', 'Mitch')]), 'plain')!
    expect(plain).toMatchObject({ kind: 'drink', isTakeover: true, title: 'Cheers!' })
    expect(plain.text).toBe('<strong>Tyler</strong> gives <strong>Mitch</strong> a drink')
    expect(plain.detail).toBe('“Merry &lt;Christmas&gt;”')

    const christmas = celebrationFor(FeedItem.fromLobbyEvent(event), lobby([giver, member('m', 'Mitch')]), 'christmas')!
    expect(christmas).toMatchObject({ title: 'Ho ho ho!', emoji: '🎁' })
    expect(christmas.text).toContain('gifts')
  })

  it('names who arrived in the banner title, so its emoji is not read as the arrival', () => {
    const arrival = (type: LobbyEventType, theme: 'plain' | 'christmas', lobbyMemberId = 'm') =>
      celebrationFor(FeedItem.fromLobbyEvent(lobbyEvent(type, { lobbyMemberId })), l, theme)!

    expect(arrival(LobbyEventType.UserJoined, 'christmas')).toMatchObject({ title: 'Mitch joined the party', emoji: '🎉' })
    expect(arrival(LobbyEventType.UserJoined, 'plain')).toMatchObject({ title: 'Mitch joined', emoji: '👋' })
    expect(arrival(LobbyEventType.UserRejoined, 'christmas').title).toBe('Mitch is back')
    expect(arrival(LobbyEventType.UserJoined, 'christmas', 'gone').title).toBe('Someone joined the party')
  })

  it('banners callouts and news, and leaves quieter items to the feed', () => {
    const banner = (type: LobbyEventType) => celebrationFor(FeedItem.fromLobbyEvent(lobbyEvent(type)), l, 'plain')

    expect(banner(LobbyEventType.OnFire)).toMatchObject({ kind: 'callout', isTakeover: false, emoji: '🔥' })
    expect(banner(LobbyEventType.GoalRemoved)).toMatchObject({ kind: 'news', isTakeover: false })
    expect(banner(LobbyEventType.UserJoined)).toMatchObject({ kind: 'news' })
    // The goal's takeover names who earned a drink.
    expect(banner(LobbyEventType.DrinkAwarded)).toBeUndefined()
    expect(banner(LobbyEventType.NewPick)).toBeUndefined()
    expect(celebrationFor(goalItem(LOBBY_GAME, play(5, PlayType.Penalty)), l, 'plain')).toBeUndefined()
  })
})

describe('goalGivers', () => {
  it('names who picked the scorer until the drinks arrive, then who earned one', () => {
    const tyler = member('t', 'Tyler', [pick('p1', MCDAVID)])
    const mitch = member('m', 'Mitch', [pick('p2', MCDAVID, [], { isActive: false })])
    expect(goalGivers(lobby([tyler, mitch]), LOBBY_GAME, 1, MCDAVID)).toEqual(['Tyler'])

    tyler.picks[0].drinks.push(drink(1))
    const jo = member('j', 'Jo', [pick('p3', 8, [drink(1)])])
    expect(goalGivers(lobby([tyler, mitch, jo]), LOBBY_GAME, 1, MCDAVID)).toEqual(['Tyler', 'Jo'])
  })

  it('is nobody when the scorer is not known yet', () => {
    expect(goalGivers(lobby([member('t', 'Tyler', [pick('p1', MCDAVID)])]), LOBBY_GAME, 1, undefined)).toEqual([])
  })
})

describe('drinksToGive', () => {
  it('says the givers hand drinks out, for one or several', () => {
    expect(drinksToGive(1)).toBe('has a drink to give')
    expect(drinksToGive(2)).toBe('have drinks to give')
  })
})

describe('joinNames', () => {
  it('reads naturally', () => {
    expect(joinNames([])).toBe('')
    expect(joinNames(['Sam'])).toBe('Sam')
    expect(joinNames(['Sam', 'Alex'])).toBe('Sam & Alex')
    expect(joinNames(['Sam', 'Alex', 'Jo'])).toBe('Sam, Alex & Jo')
  })
})

describe('snowflakes', () => {
  it('spreads the snow across the screen, already falling', () => {
    const flakes = snowflakes(10, () => 0.5)
    expect(flakes).toHaveLength(10)
    expect(flakes.every((f) => f.left >= 0 && f.left < 100 && f.delayS <= 0)).toBe(true)
    expect(flakes[0].left).toBeLessThan(flakes[9].left)
  })
})
