import LobbyEventType from '@/enums/lobbyEventType'
import FeedItemType from '@/enums/feedItemType'
import PlayType from '@/enums/playType'
import PeriodType from '@/enums/periodType'
import type FeedItem from '@/models/feedItem'
import { bannerStyle, isCallout } from '@/helpers/calloutHelpers'
import { goalDrinks } from '@/helpers/feedHelpers'
import { messageForDrinkEvent } from '@/helpers/drinkMessageHelpers'
import { memberName } from '@/helpers/memberNameHelpers'
import { recapStandings } from '@/helpers/recapHelpers'
import { memberBannerUrl } from '@/helpers/bannerHelpers'
import { escapeHtml } from '@/helpers/htmlHelpers'

/** How the TV page is dressed: for Christmas (snow, lights, Santa hats), or as the app always looks. */
export type TvTheme = 'christmas' | 'plain'

/** `?theme=christmas` or `?theme=plain` picks one; otherwise it's Christmas from December 1st to January 6th. */
export function tvTheme(requested: unknown, now: Date): TvTheme {
  if (requested === 'christmas' || requested === 'plain') return requested
  const isChristmasSeason = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6)
  return isChristmasSeason ? 'christmas' : 'plain'
}

/** A row of the TV's standings. */
export interface TvStanding {
  member: LobbyMember
  /** Drinks their picks earned that they haven't handed out yet. */
  toGive: number
  given: number
  taken: number
  /** How many players they picked tonight. */
  picks: number
  /** Goals their picks have scored tonight (not counting the shootout). */
  goals: number
  /** Their banner, drawn behind their row; none for guests. */
  bannerUrl?: string
}

/** Every member with their drinks, picks and goals tonight, most drinks given first (as the post-game standings). */
export function tvStandings(lobby: Lobby, games: Game[]): TvStanding[] {
  return recapStandings(lobby).map(({ member, given, taken }) => {
    const activePicks = member.picks.filter((p) => p.isActive)
    return {
      member,
      given,
      taken,
      toGive: activePicks.flatMap((p) => p.drinks).filter((d) => !d.recipientLobbyMemberId).length,
      picks: activePicks.length,
      goals: activePicks.reduce((sum, pick) => sum + goalsTonight(pick, games), 0),
      bannerUrl: memberBannerUrl(member)
    }
  })
}

function goalsTonight(pick: LobbyMemberPick, games: Game[]): number {
  const game = games.find((g) => g.id === pick.gameId)
  return (
    game?.plays.filter((p) => p.type === PlayType.Goal && p.primaryPlayerId === pick.playerId && p.periodType !== PeriodType.Shootout).length ?? 0
  )
}

/** Something that just happened, shown big on the TV. */
export interface Celebration {
  /** The feed item it's for. */
  key: string
  kind: 'goal' | 'drink' | 'callout' | 'news'
  /** Takeovers fill the screen (goals in the lobby's games, drinks); the rest are banners across the top. */
  isTakeover: boolean
  /** The big word or line: "GOAL!", "Cheers!", a callout's title. */
  title: string
  /** HTML (names escaped): the scorer, who gave whom a drink, the callout's text. */
  text: string
  /** HTML, quieter: the score and time, what the giver said. */
  detail?: string
  color: string
  /** What rains down the screen. */
  emoji: string
  /** For a goal: its game and play (the drinks it earned are looked up live, as they arrive) and the team's logo. */
  goal?: { gameId: number; playId: number; playerId?: number; teamAbbreviation?: string }
  durationMs: number
}

const GOAL_MS = 9000
const DRINK_MS = 6500
const CALLOUT_MS = 6000
const NEWS_MS = 4500

/**
 * What the TV makes of a new feed item: a celebration, or nothing (it only appears in the feed). Goals in the lobby's
 * games take over the screen, as do drinks handed out; callouts, corrections, finals and arrivals get a banner. A drink
 * earned isn't shown on its own: the goal's takeover names who earned one.
 * @param item Its text already filled in from the lobby.
 */
export function celebrationFor(item: FeedItem, lobby: Lobby, theme: TvTheme): Celebration | undefined {
  const isChristmas = theme === 'christmas'
  const base = { key: item.key }

  if (item.type === FeedItemType.GameEvent) {
    const isLobbyGame = item.gameId != null && lobby.gameIds.includes(item.gameId)
    if (item.subType === PlayType.Goal && item.gameId != null && item.playId != null) {
      return {
        ...base,
        kind: 'goal',
        isTakeover: isLobbyGame,
        title: 'GOAL!',
        text: item.text,
        detail: `${escapeHtml(item.title.replace(/^Goal · /, ''))} · ${escapeHtml(item.detail)}`,
        color: item.teams[0]?.color ?? '#dc3545',
        emoji: isChristmas ? '🎄' : '🚨',
        goal: { gameId: item.gameId, playId: item.playId, playerId: item.playerId, teamAbbreviation: item.teams[0]?.abbreviation },
        durationMs: isLobbyGame ? GOAL_MS : NEWS_MS
      }
    }
    if (item.subType === PlayType.GameEnd && isLobbyGame)
      return { ...base, kind: 'news', isTakeover: false, title: 'Final', text: item.text, color: '#57534e', emoji: '🏁', durationMs: NEWS_MS }
    return undefined
  }

  const event = item.lobbyEvent
  if (!event) return undefined

  if (isCallout(event.lobbyEventType)) {
    const style = bannerStyle(event.lobbyEventType)!
    return {
      ...base,
      kind: 'callout',
      isTakeover: false,
      title: event.title,
      text: event.text,
      color: style.color,
      emoji: style.emoji,
      durationMs: CALLOUT_MS
    }
  }

  switch (event.lobbyEventType) {
    case LobbyEventType.DrinkAssigned: {
      const giver = escapeHtml(memberName(lobby, event.lobbyMemberId) ?? 'Someone')
      const recipient = escapeHtml(memberName(lobby, event.lobbyMember2Id) ?? 'someone')
      const message = messageForDrinkEvent(lobby, event)
      return {
        ...base,
        kind: 'drink',
        isTakeover: true,
        title: isChristmas ? 'Ho ho ho!' : 'Cheers!',
        text: `<strong>${giver}</strong> ${isChristmas ? 'gifts' : 'gives'} <strong>${recipient}</strong> a drink`,
        detail: message ? `“${escapeHtml(message)}”` : undefined,
        color: isChristmas ? '#c8102e' : '#ffb100',
        emoji: isChristmas ? '🎁' : '🍺',
        durationMs: DRINK_MS
      }
    }
    case LobbyEventType.GoalRemoved:
    case LobbyEventType.GoalChanged:
    case LobbyEventType.PickScratched:
      return { ...base, kind: 'news', isTakeover: false, title: event.title, text: event.text, color: '#57534e', emoji: '📢', durationMs: NEWS_MS }
    case LobbyEventType.UserJoined:
    case LobbyEventType.UserRejoined: {
      // The name leads, so an emoji in front isn't read as who arrived ("🎅 Joined the party").
      const who = memberName(lobby, event.lobbyMemberId) ?? 'Someone'
      const isBack = event.lobbyEventType === LobbyEventType.UserRejoined
      return {
        ...base,
        kind: 'news',
        isTakeover: false,
        title: isBack ? `${who} is back` : isChristmas ? `${who} joined the party` : `${who} joined`,
        text: event.text,
        color: isChristmas ? '#15803d' : '#007bff',
        emoji: isChristmas ? '🎉' : '👋',
        durationMs: NEWS_MS
      }
    }
    default:
      return undefined
  }
}

/**
 * Who has a goal's drinks to hand out: the members who earned one, once the server has awarded them; until then,
 * everyone with an active pick of the scorer (who will). Names, in the lobby's order.
 */
export function goalGivers(lobby: Lobby, gameId: number, playId: number, playerId: number | undefined): string[] {
  const earners = goalDrinks(lobby, gameId, playId).map((d) => d.earner)
  if (earners.length) return [...new Set(earners)]
  if (playerId == null) return []
  return lobby.members.filter((m) => m.picks.some((p) => p.isActive && p.gameId === gameId && p.playerId === playerId)).map((m) => m.name)
}

/** What follows the givers' names: they earned a drink to hand out, not one to drink. */
export function drinksToGive(giverCount: number): string {
  return giverCount === 1 ? 'has a drink to give' : 'have drinks to give'
}

/** "Sam", "Sam & Alex", "Sam, Alex & Jo". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

export interface Snowflake {
  /** Across the screen, in %. */
  left: number
  /** In px. */
  size: number
  /** Negative, so the snow is already falling when the page opens. */
  delayS: number
  durationS: number
  /** Sideways sway, in px. */
  sway: number
  opacity: number
}

/** Gently falling snow, spread across the screen. `random` is injectable for tests. */
export function snowflakes(count = 60, random: () => number = Math.random): Snowflake[] {
  const between = (min: number, max: number) => min + random() * (max - min)
  return Array.from({ length: count }, (_, i) => ({
    left: Math.min(99, ((i + random()) / count) * 100),
    size: Math.round(between(8, 26)),
    delayS: -Math.round(between(0, 20)),
    durationS: Math.round(between(10, 22)),
    sway: Math.round(between(-60, 60)),
    opacity: Math.round(between(0.35, 0.95) * 100) / 100
  }))
}
