<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { format } from 'date-fns'
import { useLobbyStore } from '@/stores/lobby'
import { useGamesStore } from '@/stores/games'
import { useSystemStore } from '@/stores/system'
import { useUserStore } from '@/stores/user'
import { useLobbyWatch } from '@/composables/useLobbyWatch'
import { useTvCelebrations } from '@/composables/useTvCelebrations'
import { useStuckPageReload } from '@/composables/useStuckPageReload'
import { useWakeLock } from '@/composables/useWakeLock'
import { useTvSound } from '@/composables/useTvSound'
import { parseLobbyEventText } from '@/helpers/lobbyEventTemplateHelpers'
import { buildFeedItems } from '@/helpers/feedHelpers'
import { sortGamesForLobby } from '@/helpers/gameHelpers'
import { tvStandings, tvTheme } from '@/helpers/tvHelpers'
import VLogo from '@/components/VLogo.vue'
import VTvSnow from '@/components/tv/VTvSnow.vue'
import VTvLights from '@/components/tv/VTvLights.vue'
import VTvScores from '@/components/tv/VTvScores.vue'
import VTvStandings from '@/components/tv/VTvStandings.vue'
import VTvFeed from '@/components/tv/VTvFeed.vue'
import VTvChat from '@/components/tv/VTvChat.vue'
import VTvCelebration from '@/components/tv/VTvCelebration.vue'

/** A sync older than this means the page may be missing things: the status says so. Resyncs come every 5 minutes. */
const STALE_AFTER_MS = 6 * 60_000

/**
 * A lobby on a TV for everyone in the room: the players, scores, feed and chat, with goals and drinks taking over the
 * screen. Nothing to click: it watches the lobby (without joining it) and everyone plays on their phones. Built to be
 * left running all night (see useLobbyWatch and useStuckPageReload).
 */
const route = useRoute()
const router = useRouter()
const joinCode = route.params.joinCode as string
const theme = tvTheme(route.query.theme, new Date())
const isChristmas = theme === 'christmas'

const store = useLobbyStore()
const gamesStore = useGamesStore()
const { lobby, events, chatMessages } = storeToRefs(store)
const { games } = storeToRefs(gamesStore)
const { appIsTestMode } = storeToRefs(useSystemStore())

const { start, isLoading, isMissing, lastSyncedAt } = useLobbyWatch({
  joinCode,
  onEnded: () => router.replace({ name: 'LobbyReview', params: { joinCode } })
})
useStuckPageReload(lastSyncedAt)
useWakeLock()
const sound = useTvSound()

onMounted(async () => {
  // Every visitor has a session (a guest one if nothing else); the API needs it.
  await useUserStore().initialize()
  await start()
})

//#region what's shown
const feedItems = computed(() => {
  if (!lobby.value) return []
  const templated = events.value.map((event) => parseLobbyEventText(event, lobby.value!, games.value))
  return buildFeedItems(games.value, templated, lobby.value.created, appIsTestMode.value)
})
const feedItemsByKey = computed(() => new Map(feedItems.value.map((item) => [item.key, item])))
const lobbyGames = computed(() => {
  const ids = lobby.value?.gameIds ?? []
  return sortGamesForLobby(
    games.value.filter((g) => ids.includes(g.id)),
    ids
  )
})
const standings = computed(() => (lobby.value ? tvStandings(lobby.value, games.value) : []))

const { current: celebration } = useTvCelebrations({
  items: () => feedItems.value,
  lobby: () => lobby.value,
  theme,
  isReady: () => !isLoading.value && !!lobby.value
})
watch(celebration, (c) => {
  if (!c) return
  sound.play(c.kind === 'goal' && c.isTakeover ? 'horn' : c.kind === 'drink' ? 'bells' : 'chime')
})
//#endregion

//#region header
const now = ref(new Date())
const clock = window.setInterval(() => (now.value = new Date()), 10_000)
onScopeDispose(() => window.clearInterval(clock))
const isStale = computed(() => !lastSyncedAt.value || now.value.getTime() - lastSyncedAt.value > STALE_AFTER_MS)
const site = window.location.host
//#endregion
</script>

<template>
  <div class="tv-page" :class="{ christmas: isChristmas }">
    <VTvSnow v-if="isChristmas" />

    <header class="tv-header">
      <VTvLights v-if="isChristmas" />
      <VLogo class="logo" />
      <div v-if="isChristmas" class="greeting">Merry Christmas! 🎄</div>
      <span class="spacer"></span>
      <div v-if="lobby && !isMissing" class="join">
        <span class="join-label">Join on your phone</span>
        <span class="join-how"
          >{{ site }} · code <strong>{{ joinCode }}</strong></span
        >
      </div>
      <div class="status">
        <span class="clock">{{ format(now, 'h:mm') }}</span>
        <span v-if="lobby && !isMissing" class="connection" :class="{ stale: isStale }">{{ isStale ? 'Reconnecting…' : 'Live' }}</span>
        <span class="sound">{{ sound.isOn.value ? '🔊' : '🔇 Press any key for sound' }}</span>
      </div>
    </header>

    <div v-if="isMissing" class="message-screen">There's no lobby {{ joinCode }}. Check the code and try again.</div>
    <div v-else-if="isLoading || !lobby" class="message-screen">
      <div class="spinner-border text-white" role="status"><span class="visually-hidden">Loading…</span></div>
      <span>Getting lobby {{ joinCode }}…</span>
    </div>

    <template v-else>
      <VTvScores v-if="lobbyGames.length" class="scores" :games="lobbyGames" />
      <main class="tv-main">
        <VTvStandings :standings="standings" :hats="isChristmas" />
        <VTvFeed :items="feedItems" />
        <VTvChat :messages="chatMessages" :feed-items="feedItemsByKey" />
      </main>

      <VTvCelebration
        v-if="celebration"
        :key="celebration.key"
        :celebration="celebration"
        :lobby="lobby"
        :item="feedItemsByKey.get(celebration.key)"
        :theme="theme"
      />
    </template>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.tv-page {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  // Everything on the page is sized from this, so it fills any screen from a laptop to a 4K TV.
  font-size: clamp(12px, 1.05vw, 40px);
  color: map-get($custom-colors, 'stone-0');
  background: radial-gradient(ellipse at top, map-get($custom-colors, 'stone-800'), map-get($custom-colors, 'stone-1000') 70%);
  cursor: none;
}

.tv-page.christmas {
  background:
    radial-gradient(ellipse at 15% 0%, rgba(200, 16, 46, 0.35), transparent 50%),
    radial-gradient(ellipse at 85% 0%, rgba(21, 128, 61, 0.35), transparent 50%), linear-gradient(#0b1a12, #070b09);
}

.tv-header {
  flex: none;
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 1.5em;
  padding: 1.4em 1.5em 0.6em;
}

.logo {
  height: 2.4em;
}

.spacer {
  flex: 1;
}

.greeting {
  font-size: 1.6em;
  font-weight: 800;
  color: #ffd9d9;
  text-shadow: 0 0 0.6em rgba(212, 36, 38, 0.9);
}

.join {
  display: flex;
  flex-direction: column;
  padding: 0.3em 1em;
  border-radius: 0.6em;
  background: map-get($custom-colors, 'primary');
  color: map-get($custom-colors, 'stone-900');
  line-height: 1.15;
}

.join-label {
  font-size: 0.7em;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.join-how {
  font-size: 1.3em;
  font-weight: 700;
}

.join-how strong {
  letter-spacing: 0.12em;
}

.status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.2;
}

.clock {
  font-size: 1.6em;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.connection {
  font-size: 0.75em;
  font-weight: 800;
  text-transform: uppercase;
  color: #4ade80;
}

.connection::before {
  content: '● ';
}

.connection.stale {
  color: map-get($custom-colors, 'amber-400');
}

.sound {
  font-size: 0.7em;
  color: map-get($custom-colors, 'stone-400');
}

.scores {
  flex: none;
  position: relative;
  z-index: 2;
  margin-bottom: 0.6em;
}

.tv-main {
  position: relative;
  z-index: 2;
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 0.85fr);
  // The panels fill what's left of the screen and never grow past it, however much is in them.
  grid-template-rows: minmax(0, 1fr);
  gap: 0.8em;
  padding: 0 1.2em 1.2em;
}

.message-screen {
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1em;
  align-items: center;
  justify-content: center;
  font-size: 2em;
  font-weight: 700;
}
</style>

<!-- The panels' frame, shared by the TV's components. -->
<style lang="scss">
@import '@/assets/scss/custom-colors.scss';

.tv-page .tv-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border-radius: 1em;
  background: rgba(19, 16, 14, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(4px);
}

.tv-page.christmas .tv-panel {
  border-color: rgba(212, 36, 38, 0.35);
}

.tv-page .panel-title {
  display: flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.5em 0.9em;
  font-size: 1.15em;
  font-weight: 900;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  background: rgba(0, 0, 0, 0.3);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}
</style>
