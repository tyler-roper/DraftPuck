import NotificationPreference from '@/enums/notificationPreference'

/** The settings that can differ per lobby. */
export type LobbyNotificationKey =
  'drinkAwardedNotificationPreference' | 'drinkReceivedNotificationPreference' | 'chatNotificationPreference' | 'pickingStartedNotificationPreference'

/** Every setting a user has defaults for: the lobby ones, plus achievements, the recap and friends (which aren't tied to a lobby). */
export type NotificationKey =
  LobbyNotificationKey | 'achievementAwardedNotificationPreference' | 'recapNotificationPreference' | 'friendNotificationPreference'

export type LobbyNotificationPreferences = Record<LobbyNotificationKey, NotificationPreference>
export type NotificationPreferences = Record<NotificationKey, NotificationPreference>

export interface NotificationOption {
  value: NotificationPreference
  /** One short word for the switch: "Off", "Mine", "All". */
  label: string
  /** What the player will hear about with this choice, shown under the setting's title. */
  summary: string
}

export interface NotificationSetting {
  key: NotificationKey
  /** A uicons name (solid rounded). */
  icon: string
  title: string
  options: NotificationOption[]
}

const off: NotificationOption = { value: NotificationPreference.None, label: 'Off', summary: "You won't be notified." }
const on = (summary: string): NotificationOption => ({ value: NotificationPreference.All, label: 'On', summary })

/** Each setting's title and choices, in display order. */
export const notificationSettings: NotificationSetting[] = [
  {
    key: 'drinkAwardedNotificationPreference',
    icon: 'siren-on',
    title: 'Drinks awarded',
    options: [
      off,
      { value: NotificationPreference.Relevant, label: 'Mine', summary: 'When one of your picks scores.' },
      { value: NotificationPreference.All, label: 'All', summary: "Whenever anyone's pick scores." }
    ]
  },
  {
    key: 'drinkReceivedNotificationPreference',
    icon: 'beer',
    title: 'Drinks handed out',
    options: [
      off,
      { value: NotificationPreference.Relevant, label: 'To me', summary: 'When someone gives you a drink.' },
      { value: NotificationPreference.All, label: 'All', summary: 'Whenever anyone gives out a drink.' }
    ]
  },
  {
    key: 'chatNotificationPreference',
    icon: 'comment-alt',
    title: 'Chat',
    options: [
      off,
      { value: NotificationPreference.Relevant, label: '@Me', summary: 'When someone @mentions you.' },
      { value: NotificationPreference.All, label: 'All', summary: 'Every new message.' }
    ]
  },
  {
    key: 'pickingStartedNotificationPreference',
    icon: 'alarm-clock',
    title: 'Picking opens',
    options: [off, on('When a game opens for picks, 30 minutes before puck drop.')]
  },
  {
    key: 'achievementAwardedNotificationPreference',
    icon: 'trophy-star',
    title: 'Achievements',
    options: [off, on('When you earn a new one.')]
  },
  {
    key: 'recapNotificationPreference',
    icon: 'chart-histogram',
    title: 'Post-game recap',
    options: [off, on('The day after a lobby, with your awards.')]
  },
  {
    key: 'friendNotificationPreference',
    icon: 'users-alt',
    title: 'Friends & invites',
    options: [off, on('Friend requests and lobby invites.')]
  }
]

/** What a setting's current choice means, for the line under its title. */
export function notificationSummary(setting: NotificationSetting, value: NotificationPreference): string {
  return (setting.options.find((o) => o.value === value) ?? setting.options[0]!).summary
}

export const lobbyNotificationKeys: LobbyNotificationKey[] = [
  'drinkAwardedNotificationPreference',
  'drinkReceivedNotificationPreference',
  'chatNotificationPreference',
  'pickingStartedNotificationPreference'
]

/** The settings that aren't tied to a lobby, so only the user has them. */
export const accountNotificationKeys: NotificationKey[] = [
  'achievementAwardedNotificationPreference',
  'recapNotificationPreference',
  'friendNotificationPreference'
]

export const allNotificationKeys: NotificationKey[] = [...lobbyNotificationKeys, ...accountNotificationKeys]

/** Just the given settings, copied out of something that has them (a user, or a lobby's settings). */
export function pickPreferences<K extends NotificationKey>(
  source: Partial<Record<K, NotificationPreference>>,
  keys: K[]
): Record<K, NotificationPreference> {
  return Object.fromEntries(keys.map((key) => [key, source[key] ?? NotificationPreference.None])) as Record<K, NotificationPreference>
}

export function hasPreferenceChanges<K extends NotificationKey>(
  current: Record<K, NotificationPreference>,
  saved: Record<K, NotificationPreference>,
  keys: K[]
): boolean {
  return keys.some((key) => current[key] !== saved[key])
}
