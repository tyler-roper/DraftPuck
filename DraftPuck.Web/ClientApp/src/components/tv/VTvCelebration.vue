<script setup lang="ts">
import { computed } from 'vue'
import { rainDrops } from '@/helpers/calloutHelpers'
import { celebrationFor, drinksToGive, goalGivers, joinNames, type Celebration, type TvTheme } from '@/helpers/tvHelpers'
import { lightTeamLogoUrl } from '@/helpers/teamLogos'
import type FeedItem from '@/models/feedItem'

/**
 * Something that just happened, shown big on the TV: a takeover of the whole screen (goals in the lobby's games,
 * drinks handed out) or a banner across the top (callouts and news). Shown for the celebration's duration.
 */
const props = defineProps<{
  celebration: Celebration
  lobby: Lobby
  /** The feed item as it is now. */
  item?: FeedItem
  theme: TvTheme
}>()

const isChristmas = computed(() => props.theme === 'christmas')
/**
 * Redrawn from the item and lobby as they are now: the push can arrive before the lobby refetch that names a new
 * member, and a goal's scorer can be filled in after it first shows. Its size and duration stay as they started.
 */
const c = computed<Celebration>(() => {
  const live = props.item && celebrationFor(props.item, props.lobby, props.theme)
  return live ? { ...live, isTakeover: props.celebration.isTakeover, durationMs: props.celebration.durationMs } : props.celebration
})
const text = computed(() => c.value.text)
const goal = computed(() => c.value.goal)
const logo = computed(() => (goal.value?.teamAbbreviation ? lightTeamLogoUrl({ abbreviation: goal.value.teamAbbreviation }) : undefined))
/** Who has the goal's drinks to hand out, filled in as the drinks arrive. */
const givers = computed(() => {
  const g = goal.value
  if (!g) return []
  return goalGivers(props.lobby, g.gameId, g.playId, g.playerId)
})
// Made once per celebration (each gets a new component), so the drops don't reshuffle mid-fall.
const drops = rainDrops(c.value.isTakeover ? 46 : 24)
</script>

<template>
  <div
    class="celebration"
    :class="[c.isTakeover ? 'takeover' : 'banner', `kind-${c.kind}`, { christmas: isChristmas }]"
    :style="{ '--color': c.color, '--duration': `${c.durationMs}ms` }"
    role="status"
    aria-live="polite"
  >
    <div v-if="c.isTakeover && c.kind === 'goal'" class="sirens" aria-hidden="true">
      <span class="beam left"></span>
      <span class="beam right"></span>
    </div>

    <div class="rain" aria-hidden="true">
      <span
        v-for="(drop, i) in drops"
        :key="i"
        class="drop"
        :style="{
          left: `${drop.left}%`,
          fontSize: `${drop.size * (c.isTakeover ? 1.8 : 1.2)}px`,
          animationDelay: `${drop.delayMs}ms`,
          animationDuration: `${drop.durationMs * 1.3}ms`,
          '--drift': `${drop.drift}px`,
          '--spin': `${drop.spin}deg`
        }"
        >{{ c.emoji }}</span
      >
    </div>

    <div class="card">
      <img v-if="logo && c.isTakeover" class="logo" :src="logo" alt="" />
      <div class="title">
        <img v-if="logo && !c.isTakeover" class="mini-logo" :src="logo" alt="" />
        <span v-else-if="!c.isTakeover" class="emoji">{{ c.emoji }}</span>
        {{ c.title }}
      </div>
      <!-- HTML built from escaped names. -->
      <div class="text" v-html="text"></div>
      <div v-if="c.detail" class="detail" v-html="c.detail"></div>
      <div v-if="goal && c.isTakeover" class="givers">
        <template v-if="givers.length"
          >🍺 <strong>{{ joinNames(givers) }}</strong> {{ drinksToGive(givers.length) }}!</template
        >
        <template v-else-if="goal.playerId != null">Nobody picked this one 🫠</template>
      </div>
      <div class="timer"></div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.celebration {
  position: fixed;
  z-index: 50;
  pointer-events: none;
  color: white;
}

// --- Takeover: the whole screen ---

.takeover {
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 45%,
    color-mix(in srgb, var(--color) 85%, black) 0%,
    color-mix(in srgb, var(--color) 35%, black) 55%,
    rgba(0, 0, 0, 0.94) 100%
  );
  animation:
    takeover-in 0.45s ease-out,
    fade-out 0.6s ease-in calc(var(--duration) - 0.6s) forwards;
}

.takeover .card {
  position: relative;
  z-index: 2;
  max-width: 80vw;
  padding: 1.5em 3em 2em;
  border-radius: 1.5em;
  text-align: center;
  background: rgba(0, 0, 0, 0.35);
  box-shadow: 0 0 4em color-mix(in srgb, var(--color) 70%, transparent);
  animation: card-in 0.8s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}

.takeover.christmas .card {
  border: 0.55em solid transparent;
  background:
    linear-gradient(#1c1414, #1c1414) padding-box,
    repeating-linear-gradient(45deg, #fff 0 0.9em, #d42426 0.9em 1.8em) border-box;
}

.takeover .logo {
  width: 7em;
  height: 7em;
  object-fit: contain;
  filter: drop-shadow(0 0 1em rgba(0, 0, 0, 0.6));
  animation: spin-in 0.9s cubic-bezier(0.2, 1.3, 0.4, 1) both;
}

.takeover .title {
  font-size: 7.5em;
  font-weight: 900;
  line-height: 1;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  text-shadow:
    0 0.05em 0 rgba(0, 0, 0, 0.5),
    0 0 0.4em color-mix(in srgb, var(--color) 80%, white);
  animation: shake 0.5s ease-in-out 0.5s 3;
}

.takeover.kind-drink .title {
  font-size: 6em;
}

.takeover .text {
  margin-top: 0.3em;
  font-size: 2.8em;
  font-weight: 700;
  line-height: 1.15;
}

.takeover .detail {
  margin-top: 0.4em;
  font-size: 1.8em;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.85);
}

.takeover .givers {
  margin-top: 0.8em;
  font-size: 2.2em;
  font-weight: 800;
  color: map-get($custom-colors, 'primary');
  animation: pulse 1s ease-in-out infinite alternate;
}

.takeover .givers:empty {
  display: none;
}

// --- Banner: over the upper part of the screen, the page dimmed behind it ---

.banner {
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  // Low enough to sit over the panels, so it's plainly on top of everything.
  padding-top: 22vh;
  background: rgba(0, 0, 0, 0.5);
  animation:
    takeover-in 0.3s ease-out,
    fade-out 0.5s ease-in calc(var(--duration) - 0.5s) forwards;
}

.banner .card {
  position: relative;
  z-index: 2;
  width: min(70em, 92vw);
  overflow: hidden;
  animation: banner-in 0.55s cubic-bezier(0.2, 1.3, 0.4, 1) both;
  padding: 0.8em 1.4em 1em;
  border-radius: 1em;
  background: linear-gradient(120deg, color-mix(in srgb, var(--color) 90%, black), color-mix(in srgb, var(--color) 55%, black));
  box-shadow:
    0 0.6em 2em rgba(0, 0, 0, 0.55),
    0 0 1.5em color-mix(in srgb, var(--color) 60%, transparent);
}

// A candy-cane frame all the way round, following the rounded corners (border-image would square them off).
.banner.christmas .card {
  border: 0.4em solid transparent;
  background:
    linear-gradient(120deg, color-mix(in srgb, var(--color) 90%, black), color-mix(in srgb, var(--color) 55%, black)) padding-box,
    repeating-linear-gradient(45deg, #fff 0 0.8em, #d42426 0.8em 1.6em) border-box;
}

.banner .title {
  display: flex;
  align-items: center;
  gap: 0.4em;
  font-size: 2.2em;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.banner .mini-logo {
  width: 1.3em;
  height: 1.3em;
  object-fit: contain;
}

.banner .text {
  font-size: 1.6em;
  font-weight: 600;
}

.banner .detail {
  font-size: 1.1em;
  opacity: 0.85;
}

// --- Shared ---

.timer {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 0.3em;
  width: 100%;
  background: rgba(255, 255, 255, 0.75);
  transform-origin: left;
  animation: timer var(--duration) linear forwards;
}

.rain {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 1;
}

.drop {
  position: absolute;
  top: -10%;
  animation-name: drop-fall;
  animation-timing-function: cubic-bezier(0.35, 0, 0.8, 1);
  animation-fill-mode: both;
}

.sirens {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 0;
}

// Two red beams sweeping from the bottom corners, like a goal light.
.beam {
  position: absolute;
  bottom: -60vmax;
  width: 120vmax;
  height: 120vmax;
  background: conic-gradient(from 0deg, transparent 0deg, rgba(255, 40, 40, 0.55) 18deg, transparent 40deg, transparent 360deg);
  border-radius: 50%;
  animation: sweep 1.3s linear infinite;
  mix-blend-mode: screen;
}

.beam.left {
  left: -60vmax;
}

.beam.right {
  right: -60vmax;
  animation-direction: reverse;
}

@keyframes takeover-in {
  from {
    opacity: 0;
  }
}

@keyframes fade-out {
  to {
    opacity: 0;
  }
}

@keyframes card-in {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}

@keyframes spin-in {
  from {
    transform: scale(0) rotate(-200deg);
  }
}

@keyframes banner-in {
  from {
    transform: translateY(-40vh) scale(0.8);
  }
}

@keyframes shake {
  0%,
  100% {
    transform: rotate(0) scale(1);
  }
  25% {
    transform: rotate(-3deg) scale(1.06);
  }
  75% {
    transform: rotate(3deg) scale(1.06);
  }
}

@keyframes pulse {
  to {
    transform: scale(1.06);
  }
}

@keyframes timer {
  to {
    transform: scaleX(0);
  }
}

@keyframes drop-fall {
  from {
    transform: translate(0, 0) rotate(0);
    opacity: 1;
  }
  to {
    transform: translate(var(--drift), 115vh) rotate(var(--spin));
    opacity: 0.9;
  }
}

@keyframes sweep {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .beam,
  .rain {
    display: none;
  }
  .takeover .title,
  .takeover .givers {
    animation: none;
  }
}
</style>
