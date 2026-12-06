import { describe, expect, it } from 'vitest'
import LobbyEventType from '@/enums/lobbyEventType'
import { drinkAvatarMemberId, feedAccentColor, lobbyEventStyle } from '@/helpers/feedItemStyles'

describe('lobbyEventStyle', () => {
  it('colours lobby events by kind', () => {
    expect(lobbyEventStyle(LobbyEventType.DrinkAwarded).tone).toBe('drink')
    expect(lobbyEventStyle(LobbyEventType.NewPick).tone).toBe('pick')
    expect(lobbyEventStyle(LobbyEventType.UserJoined).tone).toBe('social')
    expect(lobbyEventStyle(LobbyEventType.GoalChanged).tone).toBe('correction')
  })

  it('gives callouts their own colour and icon', () => {
    expect(lobbyEventStyle(LobbyEventType.OnFire)).toMatchObject({ tone: 'callout', icon: 'fire-flame-curved', color: '#ff6a00' })
  })

  it('shows the earner on a drink awarded and the drinker on a drink assigned', () => {
    const event = { lobbyMemberId: 'tyler', lobbyMember2Id: 'casey' } as LobbyEvent

    expect(drinkAvatarMemberId(event, lobbyEventStyle(LobbyEventType.DrinkAwarded).avatar!)).toBe('tyler')
    expect(drinkAvatarMemberId(event, lobbyEventStyle(LobbyEventType.DrinkAssigned).avatar!)).toBe('casey')
  })

  it("draws event types it doesn't know as plain events", () => {
    expect(lobbyEventStyle(999 as LobbyEventType)).toEqual({ tone: 'social', icon: 'info' })
  })
})

describe('feedAccentColor', () => {
  const event = (lobbyEventType: LobbyEventType) => ({ teams: [], lobbyEvent: { lobbyEventType } as LobbyEvent })
  const edm = { abbreviation: 'EDM', logo: 'EDM.png', color: '#041E42' }
  const cgy = { abbreviation: 'CGY', logo: 'CGY.png', color: '#C8102E' }

  it("colours a goal or penalty by its team, and what's about both teams grey", () => {
    expect(feedAccentColor({ teams: [edm], lobbyEvent: undefined })).toBe('#041E42')
    expect(feedAccentColor({ teams: [cgy, edm], lobbyEvent: undefined })).toBe('#a8a29e')
  })

  it('colours a lobby event by its tone, and a callout by its own colour', () => {
    expect(feedAccentColor(event(LobbyEventType.DrinkAwarded))).toBe('#ffb100')
    expect(feedAccentColor(event(LobbyEventType.GoalRemoved))).toBe('#f87171')
    expect(feedAccentColor(event(LobbyEventType.OnFire))).toBe('#ff6a00')
  })
})
