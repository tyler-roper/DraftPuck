import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useLobbyStore } from '@/stores/lobby'
import { useUserStore } from '@/stores/user'
import { useLobbyEvents, type LobbyEventReactions } from '@/composables/useLobbyEvents'
import { useLobbyChat } from '@/composables/useLobbyChat'
import LobbyEventType from '@/enums/lobbyEventType'
import LobbyService from '@/services/LobbyService'

function setup() {
  setActivePinia(createPinia())
  useUserStore().currentUser = { id: 'u1' } as User
  const store = useLobbyStore()
  store.setLobby({
    joinCode: 'ABCD',
    members: [
      { id: 'me', userId: 'u1', name: 'Mc David', picks: [], messages: [] },
      { id: 'other', userId: 'u2', name: 'Alex', picks: [], messages: [] },
      { id: 'bot', userId: 'u3', name: 'Bot', isBot: true, picks: [], messages: [] }
    ]
  } as unknown as Lobby)
  return store
}

const event = (lobbyEventType: LobbyEventType, extra: Partial<LobbyEvent> = {}) =>
  ({ id: 'e1', lobbyEventType, timeUtc: '2026-11-14T01:00:00Z', ...extra }) as unknown as LobbyEvent

describe('useLobbyEvents', () => {
  let reactions: LobbyEventReactions

  beforeEach(() => {
    reactions = { refreshLobby: vi.fn(async () => {}), showDrinkForMe: vi.fn(), showBanner: vi.fn(), notify: vi.fn(), onRemovedFromLobby: vi.fn() }
  })

  it('announces callouts with a banner, not a toast, and adds them to the feed', async () => {
    const store = setup()

    await useLobbyEvents(reactions).onLobbyEvent(event(LobbyEventType.OnFire, { lobbyMemberId: 'other' }))

    expect(reactions.showBanner).toHaveBeenCalledOnce()
    expect(reactions.notify).not.toHaveBeenCalled()
    expect(store.events).toHaveLength(1)
  })

  it('refreshes the lobby and adds the event to the feed, with its dates parsed', async () => {
    const store = setup()

    await useLobbyEvents(reactions).onLobbyEvent(event(LobbyEventType.NewPick, { lobbyMemberId: 'me' }))

    expect(reactions.refreshLobby).toHaveBeenCalledOnce()
    expect(store.events).toHaveLength(1)
    expect(store.events[0].timeUtc).toBeInstanceOf(Date)
  })

  it('sends you away when you are removed or leave, without touching the lobby', async () => {
    const store = setup()
    const { onLobbyEvent } = useLobbyEvents(reactions)

    await onLobbyEvent(event(LobbyEventType.UserRemoved, { lobbyMemberId: 'me' }))
    await onLobbyEvent(event(LobbyEventType.UserLeft, { lobbyMemberId: 'me' }))

    expect(vi.mocked(reactions.onRemovedFromLobby).mock.calls).toEqual([['You were removed from the lobby.'], ['You left the lobby.']])
    expect(reactions.refreshLobby).not.toHaveBeenCalled()
    expect(store.events).toEqual([])
  })

  it("treats someone else's removal as a normal event", async () => {
    setup()

    await useLobbyEvents(reactions).onLobbyEvent(event(LobbyEventType.UserRemoved, { lobbyMemberId: 'other' }))

    expect(reactions.onRemovedFromLobby).not.toHaveBeenCalled()
    expect(reactions.refreshLobby).toHaveBeenCalledOnce()
  })

  it('sends the old device away when a merge moved its spot to another login', async () => {
    const store = setup()
    // The refetch finds this device's login no longer owns a spot: the original moved to the new device's login.
    reactions.refreshLobby = vi.fn(async () => {
      store.lobby!.members = store.lobby!.members.map((m) => (m.id === 'me' ? { ...m, userId: 'u9' } : m))
    })

    await useLobbyEvents(reactions).onLobbyEvent(event(LobbyEventType.MembersMerged, { lobbyMemberId: 'me', lobbyMember2Id: 'dup' }))

    expect(reactions.onRemovedFromLobby).toHaveBeenCalledWith('Your spot in this lobby moved to your other device.')
    expect(store.events).toEqual([])
  })

  it('tells the new device, and everyone else, about a merge with a toast', async () => {
    const store = setup()
    // The new device was the duplicate; after the refetch its login owns the original spot.
    store.lobby!.members[0].id = 'dup'
    reactions.refreshLobby = vi.fn(async () => {
      store.lobby!.members[0].id = 'original'
    })

    await useLobbyEvents(reactions).onLobbyEvent(event(LobbyEventType.MembersMerged, { lobbyMemberId: 'original', lobbyMember2Id: 'dup' }))

    expect(reactions.onRemovedFromLobby).not.toHaveBeenCalled()
    expect(reactions.notify).toHaveBeenCalledOnce()
    expect(store.events).toHaveLength(1)
  })

  it('shows drinks given to you as the full-screen animation, and drinks between others as a banner', async () => {
    setup()
    const { onLobbyEvent } = useLobbyEvents(reactions)

    await onLobbyEvent(event(LobbyEventType.DrinkAssigned, { lobbyMemberId: 'other', lobbyMember2Id: 'me' }))
    await onLobbyEvent(event(LobbyEventType.DrinkAssigned, { lobbyMemberId: 'me', lobbyMember2Id: 'other' }))

    expect(reactions.showDrinkForMe).toHaveBeenCalledOnce()
    expect(reactions.showBanner).toHaveBeenCalledOnce()
    expect(reactions.notify).not.toHaveBeenCalled()
  })

  it("skips a bot's earned drink, which it hands out straight away (that handout is shown instead)", async () => {
    setup()
    const { onLobbyEvent } = useLobbyEvents(reactions)

    await onLobbyEvent(event(LobbyEventType.DrinkAwarded, { lobbyMemberId: 'bot' }))
    await onLobbyEvent(event(LobbyEventType.DrinkAssigned, { lobbyMemberId: 'bot', lobbyMember2Id: 'other' }))

    expect(reactions.showBanner).toHaveBeenCalledOnce()
    expect(vi.mocked(reactions.showBanner).mock.calls[0][0].lobbyEventType).toBe(LobbyEventType.DrinkAssigned)
  })

  it('shows every drink earned as a banner, and joins as a toast', async () => {
    setup()
    const { onLobbyEvent } = useLobbyEvents(reactions)

    await onLobbyEvent(event(LobbyEventType.DrinkAwarded, { lobbyMemberId: 'me' }))
    await onLobbyEvent(event(LobbyEventType.DrinkAwarded, { lobbyMemberId: 'other' }))
    await onLobbyEvent(event(LobbyEventType.UserJoined, { lobbyMemberId: 'other' }))

    expect(reactions.showBanner).toHaveBeenCalledTimes(2)
    expect(reactions.notify).toHaveBeenCalledOnce()
  })
})

describe('useLobbyChat', () => {
  const message = (lobbyMemberId: string, text: string) => ({ lobbyMemberId, message: text, sent: '2026-11-14T01:00:00Z' }) as unknown as Message

  it("adds others' messages and counts unread ones and mentions while the chat is closed", () => {
    const store = setup()
    let chatOpen = false
    const chat = useLobbyChat(() => chatOpen)

    chat.onMessage(message('other', 'hi all'))
    chat.onMessage(message('other', 'hey @mc david'))
    chatOpen = true
    chat.onMessage(message('other', 'seen this one'))

    expect(store.chatMessages).toHaveLength(3)
    expect(chat.unreadCount.value).toBe(2)
    expect(chat.unreadMentionCount.value).toBe(1)
  })

  it('counts a reply to one of your messages as a mention', () => {
    const store = setup()
    store.lobby!.members.find((m) => m.id === 'me')!.messages.push({ id: 'mine', lobbyMemberId: 'me', message: 'Oilers in 5', sent: new Date() })
    const chat = useLobbyChat(() => false)

    chat.onMessage({ ...message('other', 'Not a chance'), id: 'r1', quote: { messageId: 'mine' } })
    chat.onMessage({ ...message('other', 'Look at this'), id: 'r2', quote: { lobbyEventId: 'e1' } })

    expect(chat.unreadCount.value).toBe(2)
    expect(chat.unreadMentionCount.value).toBe(1)
  })

  it('shows a message you sent from another device (your phone, say), without counting it as unread', () => {
    // It used to be dropped as "already shown", which is only true on the device that sent it.
    const store = setup()
    const chat = useLobbyChat(() => false)

    chat.onMessage({ ...message('me', 'from my phone'), id: 'm1' })

    expect(store.chatMessages.map((m) => m.message)).toEqual(['from my phone'])
    expect(chat.unreadCount.value).toBe(0)
  })

  it("doesn't show a message twice on the device that sent it", async () => {
    const store = setup()
    const chat = useLobbyChat(() => false)
    vi.spyOn(LobbyService, 'sendMessage').mockResolvedValueOnce(undefined)

    await store.sendMessage('mine')
    chat.onMessage({ ...vi.mocked(LobbyService.sendMessage).mock.lastCall![1] })

    expect(store.chatMessages.map((m) => m.message)).toEqual(['mine'])
    expect(chat.unreadCount.value).toBe(0)
  })

  it('clears both counts when the chat is read', () => {
    setup()
    const chat = useLobbyChat(() => false)
    chat.onMessage(message('other', '@Mc David look'))

    chat.markRead()

    expect([chat.unreadCount.value, chat.unreadMentionCount.value]).toEqual([0, 0])
  })
})
