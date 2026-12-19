import { ref } from 'vue'
import { useLobbyStore } from '@/stores/lobby'
import { useGamesStore } from '@/stores/games'
import { useLobbyConnection } from '@/composables/useLobbyConnection'
import LobbyService from '@/services/LobbyService'
import { parseAllDates } from '@/helpers/dateHelpers'
import { coalesced, hasStatus } from '@/helpers/requestHelpers'
import { compareAsc } from 'date-fns'

export interface LobbyWatchOptions {
  joinCode: string
  /** The lobby is over (the daily cutoff ended it): there's nothing live to watch. */
  onEnded: () => void
  /** Debug output; level 1-3 as in the lobby store's debug messages. */
  log?: (message: string, level: number) => void
}

/**
 * A screen watching a live lobby without playing in it (the TV page): keeps the lobby, its chat, its feed and the
 * night's games current in the stores, from pushes and from regular resyncs, for as long as the page is open.
 *
 * Built to run unattended all night: the connection retries and reconnects on its own and resyncs every few minutes;
 * the lobby is refetched after every lobby event, with overlapping refetches merged into one; and the time of the last
 * successful sync is kept, so the page can tell when it's stuck.
 */
export function useLobbyWatch({ joinCode, onEnded, log = () => {} }: LobbyWatchOptions) {
  const store = useLobbyStore()
  const gamesStore = useGamesStore()

  /** Until the first sync. */
  const isLoading = ref(true)
  /** There's no lobby with that code. */
  const isMissing = ref(false)
  /** When the page last had everything from the server (ms since the epoch). */
  const lastSyncedAt = ref<number>()

  const refreshLobby = coalesced(async () => {
    const { lobby, events } = await LobbyService.watchLobby(joinCode)
    if (!lobby.isActive) return onEnded()

    lobby.members.sort((a, b) => compareAsc(a.joined, b.joined))
    store.setLobby(lobby)
    store.setEvents(events)
  })

  async function resync() {
    try {
      await Promise.all([refreshLobby(), gamesStore.load()])
    } catch (error) {
      if (!hasStatus(error, 404)) throw error
      isMissing.value = true
      isLoading.value = false
      await connection.stop()
      return
    }
    isLoading.value = false
    lastSyncedAt.value = Date.now()
  }

  function onLobbyEvent(event: LobbyEvent) {
    parseAllDates(event)
    // In the feed at once; the refetch brings what it changed (picks, drinks, members).
    if (!store.events.some((e) => e.id === event.id)) store.addLobbyEvent(event)
    refreshLobby().catch(report)
  }

  function onMessage(message: Message) {
    parseAllDates(message)
    store.addMessageToStore(message)
  }

  function onGameChanged(changes: GameChanges) {
    parseAllDates(changes)
    gamesStore.applyChanges(changes).catch(report)
  }

  function report(error: unknown) {
    console.error(error)
    log(String(error), 3)
  }

  const connection = useLobbyConnection({
    joinCode,
    isWatching: true,
    handlers: { LobbyEvent: onLobbyEvent, Message: onMessage, LobbyStateChanged: () => refreshLobby().catch(report), GameChanged: onGameChanged },
    resync,
    log
  })

  /**
   * Connects and loads everything. A failed first load isn't the end: the connection keeps retrying, and each retry
   * resyncs.
   */
  async function start() {
    try {
      await connection.start()
    } catch (error) {
      report(error)
    }
  }

  return { start, isLoading, isMissing, lastSyncedAt }
}
