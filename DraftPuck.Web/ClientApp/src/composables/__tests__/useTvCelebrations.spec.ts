import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useTvCelebrations } from '@/composables/useTvCelebrations'
import FeedItem from '@/models/feedItem'
import LobbyEventType from '@/enums/lobbyEventType'

const lobby = { gameIds: [10], members: [], formerMembers: [] } as unknown as Lobby

let nextId = 0
function eventItem(type: LobbyEventType) {
  return FeedItem.fromLobbyEvent({ id: `e${nextId++}`, timeUtc: new Date(), title: 'T', text: 'x', lobbyEventType: type } as LobbyEvent)
}

describe('useTvCelebrations', () => {
  let scope: ReturnType<typeof effectScope>
  const items = ref<FeedItem[]>([])
  const isReady = ref(false)

  function create() {
    scope = effectScope()
    return scope.run(() => useTvCelebrations({ items: () => items.value, lobby: () => lobby, theme: 'plain', isReady: () => isReady.value }))!
  }

  async function arrive(...added: FeedItem[]) {
    items.value = [...items.value, ...added]
    await nextTick()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    items.value = []
    isReady.value = false
  })

  afterEach(() => {
    scope?.stop()
    vi.useRealTimers()
  })

  it('celebrates what arrives once the page has loaded, but not what was already there', async () => {
    const { current } = create()
    // Loading: the feed fills up as the page becomes ready.
    items.value = [eventItem(LobbyEventType.OnFire)]
    isReady.value = true
    await nextTick()
    expect(current.value).toBeUndefined()

    const fire = eventItem(LobbyEventType.OnFire)
    await arrive(fire)

    expect(current.value?.key).toBe(fire.key)
  })

  it('leaves out items that are not worth a celebration', async () => {
    const { current } = create()
    isReady.value = true
    await nextTick()

    await arrive(eventItem(LobbyEventType.NewPick), eventItem(LobbyEventType.DrinkAwarded))

    expect(current.value).toBeUndefined()
  })

  it('does not replay a catch-up after the connection dropped', async () => {
    const { current } = create()
    isReady.value = true
    await nextTick()

    await arrive(...Array.from({ length: 7 }, () => eventItem(LobbyEventType.OnFire)))

    expect(current.value).toBeUndefined()
  })

  it('skips banners that would fall too far behind, but never a takeover', async () => {
    const { current } = create()
    isReady.value = true
    await nextTick()
    const banners = Array.from({ length: 5 }, () => eventItem(LobbyEventType.OnFire))
    const drink = eventItem(LobbyEventType.DrinkAssigned)

    await arrive(...banners.slice(0, 3))
    await arrive(...banners.slice(3), drink)

    const shown: string[] = []
    for (let i = 0; i < 8 && current.value; i++) {
      shown.push(current.value.key)
      await vi.advanceTimersByTimeAsync(current.value.durationMs)
    }
    expect(shown).toEqual([banners[0].key, banners[1].key, banners[2].key, banners[3].key, drink.key])
  })
})
