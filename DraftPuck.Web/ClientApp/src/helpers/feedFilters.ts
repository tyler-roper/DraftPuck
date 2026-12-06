import FeedItemType from '@/enums/feedItemType'
import LobbyEventType from '@/enums/lobbyEventType'
import PlayType from '@/enums/playType'
import { isCallout } from '@/helpers/calloutHelpers'
import type FeedItem from '@/models/feedItem'
import type { ChoiceOption, ChoiceSetting } from '@/models/choiceSetting'

/** A choice for one kind of feed item. "mine" is items about you; "picked", goals by a player someone in the lobby picked. */
export type FeedChoice = 'off' | 'on' | 'all' | 'mine' | 'picked' | 'lobby'

/** The feed's settings, by key. The keys (and choices) are how they're saved on the device, so they must not change. */
export type FeedSettingKey =
  'games' | 'goals' | 'penalties' | 'periods' | 'finals' | 'challenges' | 'drinksEarned' | 'drinksHandedOut' | 'picks' | 'callouts' | 'people'

export type FeedFilters = Record<FeedSettingKey, FeedChoice>

export interface FeedSetting extends ChoiceSetting<FeedChoice, FeedSettingKey> {
  /** What everyone starts with: the whole feed. */
  default: FeedChoice
}

const off: ChoiceOption<FeedChoice> = { value: 'off', label: 'Off', summary: 'Hidden.', off: true }
const on = (summary: string): ChoiceOption<FeedChoice> => ({ value: 'on', label: 'On', summary })

/** The settings, in the order the page shows them: which games, then the games' plays, then the lobby's own events. */
export const FEED_SETTINGS: FeedSetting[] = [
  {
    key: 'games',
    icon: 'hockey-puck',
    title: 'Games',
    default: 'all',
    options: [
      { value: 'lobby', label: 'Lobby', summary: "Only the games this lobby is playing. Its drinks, picks and chat aren't affected." },
      { value: 'all', label: 'All', summary: "Every game tonight, including ones this lobby isn't playing." }
    ]
  },
  {
    key: 'goals',
    icon: 'siren-on',
    title: 'Goals',
    default: 'all',
    options: [
      off,
      { value: 'picked', label: 'Picked', summary: 'Only goals by players someone here picked: the ones that earn drinks.' },
      { value: 'all', label: 'All', summary: 'Every goal.' }
    ]
  },
  { key: 'penalties', icon: 'whistle', title: 'Penalties', default: 'on', options: [off, on('Who went to the box, and why.')] },
  { key: 'periods', icon: 'stopwatch', title: 'Periods', default: 'on', options: [off, on('Each period starting and ending, with the score.')] },
  { key: 'finals', icon: 'trophy', title: 'Final scores', default: 'on', options: [off, on('Each game’s final, and who scored more than once.')] },
  { key: 'challenges', icon: 'flag-alt', title: "Coach's challenges", default: 'on', options: [off, on('When a coach challenges a play.')] },
  {
    key: 'drinksEarned',
    icon: 'beer',
    title: 'Drinks earned',
    default: 'all',
    options: [
      off,
      { value: 'mine', label: 'Mine', summary: 'When one of your picks scores.' },
      { value: 'all', label: 'All', summary: "Whenever anyone's pick scores." }
    ]
  },
  {
    key: 'drinksHandedOut',
    icon: 'glass-cheers',
    title: 'Drinks handed out',
    default: 'all',
    options: [
      off,
      { value: 'mine', label: 'Mine', summary: 'Drinks you hand out, and drinks handed to you.' },
      { value: 'all', label: 'All', summary: 'Every drink handed out.' }
    ]
  },
  {
    key: 'picks',
    icon: 'badge-check',
    title: 'Picks',
    default: 'all',
    options: [
      off,
      { value: 'mine', label: 'Mine', summary: 'Your picks, and yours that are dropped or scratched.' },
      { value: 'all', label: 'All', summary: "Everyone's picks, bots' included." }
    ]
  },
  { key: 'callouts', icon: 'fire-flame-curved', title: 'Callouts', default: 'on', options: [off, on('Hot streaks, rivalries and other moments.')] },
  { key: 'people', icon: 'users-alt', title: 'Comings and goings', default: 'on', options: [off, on('People joining, leaving and changing names.')] }
]

/** Which setting decides whether an item shows; undefined for items that always show (corrections, announcements). */
export function feedSettingFor(item: Pick<FeedItem, 'type' | 'subType'>): FeedSettingKey | undefined {
  if (item.type === FeedItemType.GameEvent) {
    switch (item.subType as PlayType) {
      case PlayType.Goal:
        return 'goals'
      case PlayType.Penalty:
        return 'penalties'
      case PlayType.PeriodStart:
      case PlayType.PeriodEnd:
        return 'periods'
      case PlayType.GameEnd:
        return 'finals'
      case PlayType.Challenge:
        return 'challenges'
      default:
        return undefined
    }
  }

  const type = item.subType as LobbyEventType
  if (isCallout(type)) return 'callouts'
  switch (type) {
    case LobbyEventType.DrinkAwarded:
      return 'drinksEarned'
    case LobbyEventType.DrinkAssigned:
      return 'drinksHandedOut'
    case LobbyEventType.NewPick:
    case LobbyEventType.BotPicksMade:
    case LobbyEventType.PickRemoved:
    case LobbyEventType.PickScratched:
      return 'picks'
    case LobbyEventType.LobbyCreated:
    case LobbyEventType.UserJoined:
    case LobbyEventType.UserRejoined:
    case LobbyEventType.UserLeft:
    case LobbyEventType.UserRemoved:
    case LobbyEventType.UserPromoted:
    case LobbyEventType.UserNameChanged:
    case LobbyEventType.MembersMerged:
      return 'people'
    default:
      // Goal and drink corrections, and announcements, always show: they change what you've seen or owe.
      return undefined
  }
}

/** What filtering needs to know about the lobby: its games, who you are, and who's been picked. */
export interface FeedContext {
  lobbyGameIds: number[]
  /** Your spot in the lobby, for "Mine". */
  myMemberId: string | undefined
  /** Picked players, as `${gameId}:${playerId}`, for goals by picked players. */
  pickedPlayers: Set<string>
}

/** The lobby, as filtering needs it. */
export function feedContextFor(lobby: Pick<Lobby, 'gameIds' | 'members'>, myMemberId: string | undefined): FeedContext {
  const pickedPlayers = new Set(lobby.members.flatMap((m) => m.picks.filter((p) => p.isActive).map((p) => `${p.gameId}:${p.playerId}`)))
  return { lobbyGameIds: lobby.gameIds, myMemberId, pickedPlayers }
}

/** Whether the filters let this item through. */
export function isShown(item: FeedItem, filters: FeedFilters, context: FeedContext): boolean {
  if (item.type === FeedItemType.GameEvent && filters.games === 'lobby' && (item.gameId == null || !context.lobbyGameIds.includes(item.gameId)))
    return false

  const key = feedSettingFor(item)
  if (!key) return true

  switch (filters[key]) {
    case 'off':
      return false
    case 'picked':
      return item.gameId != null && item.playerId != null && context.pickedPlayers.has(`${item.gameId}:${item.playerId}`)
    case 'mine': {
      const event = item.lobbyEvent
      return !!context.myMemberId && !!event && (event.lobbyMemberId === context.myMemberId || event.lobbyMember2Id === context.myMemberId)
    }
    default:
      return true
  }
}

/**
 * The items the filters let through. A period's end right before the game's end (in the same game) is left out: the
 * game end says it.
 */
export function filterFeedItems(items: FeedItem[], filters: FeedFilters, context: FeedContext): FeedItem[] {
  return items.filter((item, i) => {
    if (!isShown(item, filters, context)) return false
    // Game and lobby events number their types separately, so check both are plays.
    const next = items[i + 1]
    const isPlay = (it: FeedItem | undefined, type: PlayType) => it?.type === FeedItemType.GameEvent && it.subType === type
    return !(isPlay(item, PlayType.PeriodEnd) && isPlay(next, PlayType.GameEnd) && next!.gameId === item.gameId)
  })
}

/** Everything shown. */
export function defaultFeedFilters(): FeedFilters {
  return Object.fromEntries(FEED_SETTINGS.map((s) => [s.key, s.default])) as FeedFilters
}

/** Whether every setting is at its default (the whole feed). */
export function isDefaultFeed(filters: FeedFilters): boolean {
  return FEED_SETTINGS.every((s) => filters[s.key] === s.default)
}

/** The switches the old settings page saved (shown or not), and which new setting each turned off. */
const LEGACY_SWITCHES: Record<string, FeedSettingKey> = {
  showGoals: 'goals',
  showPenalties: 'penalties',
  showPeriodStarts: 'periods',
  showPeriodEnds: 'periods',
  showGameEnds: 'finals',
  showChallenges: 'challenges',
  showUserJoin: 'people',
  showNameChange: 'people',
  showPicks: 'picks',
  showDrinkAwarded: 'drinksEarned',
  showDrinkAssigned: 'drinksHandedOut'
}

/**
 * The saved settings over the defaults, so a setting added since they were saved starts at its default. Without any,
 * the old page's switches carry over: what someone turned off stays off. Unreadable ones are ignored.
 */
export function readFeedFilters(saved: string | null, legacy: string | null = null): FeedFilters {
  const filters = defaultFeedFilters()
  const parsed = parse(saved)
  if (parsed) {
    for (const setting of FEED_SETTINGS) {
      const value = parsed[setting.key]
      if (setting.options.some((o) => o.value === value)) filters[setting.key] = value as FeedChoice
    }
    return filters
  }

  for (const [key, value] of Object.entries(parse(legacy) ?? {})) if (key in LEGACY_SWITCHES && value === false) filters[LEGACY_SWITCHES[key]] = 'off'
  return filters
}

function parse(json: string | null): Record<string, unknown> | undefined {
  if (!json) return undefined
  try {
    const parsed: unknown = JSON.parse(json)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}
