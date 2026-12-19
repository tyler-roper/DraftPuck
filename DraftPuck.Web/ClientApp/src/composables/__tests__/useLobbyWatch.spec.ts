import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type { LobbyConnectionOptions } from '@/composables/useLobbyConnection'

// The connection is faked: tests call resync and the hub handlers it was given directly.
const connection = vi.hoisted(() => ({
  options: undefined as LobbyConnectionOptions | undefined,
  start: vi.fn(),
  stop: vi.fn(async () => {})
}))
vi.mock('@/composables/useLobbyConnection', () => ({
  useLobbyConnection: (options: LobbyConnectionOptions) => {
    connection.options = options
    return { start: connection.start, stop: connection.stop, describe: () => ({}) }
  }
}))
vi.mock('@/services/LobbyService', () => ({ default: { watchLobby: vi.fn() } }))
vi.mock('@/services/GameService', () => ({ default: { getAllGames: vi.fn(async () => []), getGame: vi.fn() } }))

import { useLobbyWatch } from '@/composables/useLobbyWatch'
import { useLobbyStore } from '@/stores/lobby'
import LobbyService from '@/services/LobbyService'

const watchLobby = vi.mocked(LobbyService.watchLobby)

function watched(isActive = true, events: LobbyEvent[] = []): WatchedLobby {
  return {
    lobby: {
      joinCode: 'ABCD',
      isActive,
      members: [
        { id: 'b', name: 'Late', joined: new Date(2026, 11, 19, 20), picks: [], messages: [] },
        { id: 'a', name: 'Early', joined: new Date(2026, 11, 19, 19), picks: [], messages: [] }
      ]
    } as unknown as Lobby,
    events
  }
}

const event = (id: string) => ({ id, timeUtc: '2026-12-19T20:00:00Z', lobbyEventType: 1 }) as unknown as LobbyEvent

describe('useLobbyWatch', () => {
  let onEnded: ReturnType<typeof vi.fn>

  function create() {
    onEnded = vi.fn()
    return effectScope().run(() => useLobbyWatch({ joinCode: 'ABCD', onEnded }))!
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    watchLobby.mockReset()
    connection.start.mockReset()
    connection.stop.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('watches the lobby rather than joining it, and loads it, its chat and its feed', async () => {
    const watch = create()
    watchLobby.mockResolvedValue(watched(true, [event('e1')]))

    expect(connection.options?.isWatching).toBe(true)
    expect(watch.isLoading.value).toBe(true)
    await connection.options!.resync()

    const store = useLobbyStore()
    expect(store.lobby?.members.map((m) => m.name)).toEqual(['Early', 'Late'])
    expect(store.events.map((e) => e.id)).toEqual(['e1'])
    expect(watch.isLoading.value).toBe(false)
    expect(watch.lastSyncedAt.value).toBeDefined()
  })

  it('moves on when the lobby has ended', async () => {
    create()
    watchLobby.mockResolvedValue(watched(false))

    await connection.options!.resync()

    expect(onEnded).toHaveBeenCalled()
    expect(useLobbyStore().lobby).toBeUndefined()
  })

  it("stops for a lobby that doesn't exist, but keeps going through other failures", async () => {
    const watch = create()
    watchLobby.mockRejectedValueOnce(new Error('Network Error'))
    await expect(connection.options!.resync()).rejects.toThrow('Network Error')
    expect(watch.isMissing.value).toBe(false)

    watchLobby.mockRejectedValueOnce({ response: { status: 404 } })
    await connection.options!.resync()
    expect(watch.isMissing.value).toBe(true)
    expect(connection.stop).toHaveBeenCalled()
  })

  it('adds a pushed lobby event to the feed at once, then refetches the lobby', async () => {
    create()
    watchLobby.mockResolvedValue(watched(true, [event('e1')]))
    await connection.options!.resync()
    watchLobby.mockClear()
    watchLobby.mockResolvedValue(watched(true, [event('e1'), event('e2')]))

    connection.options!.handlers.LobbyEvent(event('e2'))

    expect(useLobbyStore().events.map((e) => e.id)).toEqual(['e1', 'e2'])
    expect(useLobbyStore().events[1].timeUtc).toBeInstanceOf(Date)
    await vi.waitFor(() => expect(watchLobby).toHaveBeenCalledOnce())
  })

  it('adds pushed chat messages', async () => {
    create()
    watchLobby.mockResolvedValue(watched())
    await connection.options!.resync()

    connection.options!.handlers.Message({ id: 'm1', lobbyMemberId: 'a', message: 'Merry Christmas', sent: '2026-12-19T20:00:00Z' })

    expect(useLobbyStore().chatMessages.map((m) => m.message)).toEqual(['Merry Christmas'])
  })

  it('keeps trying when the first load fails, rather than giving up', async () => {
    const watch = create()
    connection.start.mockRejectedValueOnce(new Error('offline'))

    await expect(watch.start()).resolves.toBeUndefined()
    expect(watch.isMissing.value).toBe(false)
  })
})
