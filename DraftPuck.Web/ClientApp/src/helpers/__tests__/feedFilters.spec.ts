import { describe, expect, it } from 'vitest'
import {
  defaultFeedFilters,
  FEED_SETTINGS,
  feedContextFor,
  feedSettingFor,
  filterFeedItems,
  isDefaultFeed,
  readFeedFilters,
  type FeedContext,
  type FeedFilters
} from '@/helpers/feedFilters'
import FeedItemType from '@/enums/feedItemType'
import LobbyEventType from '@/enums/lobbyEventType'
import PlayType from '@/enums/playType'
import type FeedItem from '@/models/feedItem'

function gameItem(key: string, subType: PlayType, gameId = 1, playerId?: number): FeedItem {
  return { key, type: FeedItemType.GameEvent, subType, gameId, playerId } as FeedItem
}

function lobbyItem(key: string, subType: LobbyEventType, event: Partial<LobbyEvent> = {}): FeedItem {
  return { key, type: FeedItemType.LobbyEvent, subType, gameId: undefined, lobbyEvent: { lobbyEventType: subType, ...event } } as FeedItem
}

const keys = (items: FeedItem[]) => items.map((i) => i.key)
/** A lobby playing game 1, where you're "me" and player 100 of game 1 has been picked. */
const context: FeedContext = { lobbyGameIds: [1], myMemberId: 'me', pickedPlayers: new Set(['1:100']) }
const withChoices = (choices: Partial<FeedFilters>) => ({ ...defaultFeedFilters(), ...choices })
const shown = (items: FeedItem[], choices: Partial<FeedFilters> = {}) => keys(filterFeedItems(items, withChoices(choices), context))

describe('filterFeedItems', () => {
  it('shows everything by default, including every game tonight', () => {
    const items = [gameItem('ours', PlayType.Goal, 1), gameItem('elsewhere', PlayType.Goal, 2), lobbyItem('pick', LobbyEventType.NewPick)]

    expect(shown(items)).toEqual(['ours', 'elsewhere', 'pick'])
  })

  it("keeps to the lobby's games when asked, leaving the lobby's own events alone", () => {
    const items = [gameItem('ours', PlayType.Penalty, 1), gameItem('elsewhere', PlayType.Penalty, 2), lobbyItem('drink', LobbyEventType.DrinkAwarded)]

    expect(shown(items, { games: 'lobby' })).toEqual(['ours', 'drink'])
  })

  it('shows only goals by picked players with Picked: the ones that earn drinks', () => {
    const items = [
      gameItem('picked', PlayType.Goal, 1, 100),
      gameItem('unpicked', PlayType.Goal, 1, 101),
      gameItem('other game', PlayType.Goal, 2, 100)
    ]

    expect(shown(items, { goals: 'picked' })).toEqual(['picked'])
  })

  it('shows only events about you with Mine: yours, or handed to you', () => {
    const items = [
      lobbyItem('my pick', LobbyEventType.NewPick, { lobbyMemberId: 'me' }),
      lobbyItem('their pick', LobbyEventType.NewPick, { lobbyMemberId: 'them' }),
      lobbyItem('drink to me', LobbyEventType.DrinkAssigned, { lobbyMemberId: 'them', lobbyMember2Id: 'me' }),
      lobbyItem('drink between them', LobbyEventType.DrinkAssigned, { lobbyMemberId: 'them', lobbyMember2Id: 'others' })
    ]

    expect(shown(items, { picks: 'mine', drinksHandedOut: 'mine' })).toEqual(['my pick', 'drink to me'])
  })

  it('hides a kind of item that is off', () => {
    const items = [gameItem('goal', PlayType.Goal), gameItem('penalty', PlayType.Penalty), lobbyItem('joined', LobbyEventType.UserJoined)]

    expect(shown(items, { penalties: 'off', people: 'off' })).toEqual(['goal'])
  })

  it('always shows corrections and announcements, whatever is off', () => {
    const everythingOff = Object.fromEntries(FEED_SETTINGS.map((s) => [s.key, s.options[0].value])) as FeedFilters
    const items = [
      lobbyItem('goal changed', LobbyEventType.GoalChanged),
      lobbyItem('drink revoked', LobbyEventType.DrinkRevoked),
      lobbyItem('broadcast', LobbyEventType.Broadcast)
    ]

    expect(keys(filterFeedItems(items, everythingOff, context))).toEqual(['goal changed', 'drink revoked', 'broadcast'])
  })

  it("leaves out a period's end right before its game's end", () => {
    const items = [gameItem('end', PlayType.PeriodEnd), gameItem('final', PlayType.GameEnd), gameItem('other', PlayType.PeriodEnd, 2)]

    expect(shown(items)).toEqual(['final', 'other'])
  })

  it("keeps a period's end before another game's end, or before a lobby event that shares the game end's number", () => {
    expect(shown([gameItem('end', PlayType.PeriodEnd, 1), gameItem('final', PlayType.GameEnd, 2)])).toEqual(['end', 'final'])
    expect(shown([gameItem('end', PlayType.PeriodEnd, 1), lobbyItem('event', PlayType.GameEnd as unknown as LobbyEventType)])).toEqual([
      'end',
      'event'
    ])
  })
})

describe('feedSettingFor', () => {
  // Game and lobby events number their types separately, so the same number means different things.
  it("reads an item's type by whether it's a play or a lobby event", () => {
    expect(feedSettingFor(gameItem('', PlayType.Goal))).toBe('goals')
    expect(feedSettingFor(lobbyItem('', LobbyEventType.DrinkAwarded))).toBe('drinksEarned')
    expect(feedSettingFor(lobbyItem('', LobbyEventType.OnFire))).toBe('callouts')
    expect(feedSettingFor(lobbyItem('', LobbyEventType.PickScratched))).toBe('picks')
    expect(feedSettingFor(lobbyItem('', LobbyEventType.UserLeft))).toBe('people')
  })
})

describe('feedContextFor', () => {
  it("collects the lobby's games and its active picks", () => {
    const lobby = {
      gameIds: [1, 2],
      members: [
        {
          picks: [
            { gameId: 1, playerId: 100, isActive: true },
            { gameId: 2, playerId: 200, isActive: false }
          ]
        }
      ]
    } as unknown as Lobby

    const built = feedContextFor(lobby, 'me')

    expect(built.lobbyGameIds).toEqual([1, 2])
    expect([...built.pickedPlayers]).toEqual(['1:100'])
  })
})

describe('readFeedFilters', () => {
  it('is the defaults when nothing was saved, or what was saved is unreadable', () => {
    expect(readFeedFilters(null)).toEqual(defaultFeedFilters())
    expect(readFeedFilters('not json')).toEqual(defaultFeedFilters())
  })

  it('keeps saved choices, starts settings added since then at their default, and ignores what it does not know', () => {
    const read = readFeedFilters(JSON.stringify({ goals: 'picked', games: 'lobby', penalties: 'sometimes', mystery: 'off' }))

    expect(read).toEqual(withChoices({ goals: 'picked', games: 'lobby' }))
  })

  // Someone who turned switches off on the old page shouldn't find them back on.
  it("carries over the old page's switches when there are no new settings", () => {
    const legacy = JSON.stringify({ showPenalties: false, showPeriodEnds: false, showPicks: true, showUserJoin: false })

    expect(readFeedFilters(null, legacy)).toEqual(withChoices({ penalties: 'off', periods: 'off', people: 'off' }))
  })

  it('prefers the new settings over the old switches', () => {
    expect(readFeedFilters(JSON.stringify({ penalties: 'on' }), JSON.stringify({ showPenalties: false })).penalties).toBe('on')
  })
})

describe('isDefaultFeed', () => {
  it('is true only when every setting shows the whole feed', () => {
    expect(isDefaultFeed(defaultFeedFilters())).toBe(true)
    expect(isDefaultFeed(withChoices({ games: 'lobby' }))).toBe(false)
  })
})
