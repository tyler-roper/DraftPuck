<script setup lang="ts">
import VTvAvatar from '@/components/tv/VTvAvatar.vue'
import { standingSubtitle } from '@/helpers/recapHelpers'
import type { TvStanding } from '@/helpers/tvHelpers'

/**
 * Everyone in the lobby on the TV: how many players they picked tonight (and their goals), the drinks they have to hand out,
 * have handed out and have taken. Rows slide when the order changes, and a count that changes pops.
 */
defineProps<{ standings: TvStanding[]; hats: boolean }>()
</script>

<template>
  <section class="tv-panel tv-standings">
    <header class="panel-title">
      <span>{{ hats ? '🎄' : '🏒' }}</span> Players
    </header>
    <TransitionGroup tag="ol" name="standing" class="rows">
      <li
        v-for="(standing, i) in standings"
        :key="standing.member.id"
        class="standing"
        :class="{ waiting: standing.toGive > 0, 'has-banner': !!standing.bannerUrl }"
        :style="standing.bannerUrl ? { '--banner': `url(${standing.bannerUrl})` } : undefined"
      >
        <span class="rank">{{ i === 0 && standing.given > 0 ? '👑' : i + 1 }}</span>
        <VTvAvatar class="avatar" :member="standing.member" :hat="hats" />
        <div class="who">
          <div class="name">{{ standing.member.name }}</div>
          <div class="meta">
            <span v-if="standingSubtitle(standing.member, undefined)" class="subtitle">{{ standingSubtitle(standing.member, undefined) }}</span>
            <span class="pick-count">{{ standing.picks ? `${standing.picks} ${standing.picks === 1 ? 'pick' : 'picks'}` : 'No picks yet' }}</span>
            <span v-if="standing.goals" :key="standing.goals" class="goals"
              >🚨 {{ standing.goals }} {{ standing.goals === 1 ? 'goal' : 'goals' }}</span
            >
          </div>
        </div>
        <div class="stats">
          <span class="stat to-give" :class="{ hot: standing.toGive > 0 }">
            <small>To give</small><b :key="standing.toGive">🍺 {{ standing.toGive }}</b>
          </span>
          <span class="stat">
            <small>Given</small><b :key="standing.given">🍻 {{ standing.given }}</b>
          </span>
          <span class="stat">
            <small>Taken</small><b :key="standing.taken">🥴 {{ standing.taken }}</b>
          </span>
        </div>
      </li>
    </TransitionGroup>
  </section>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.rows {
  display: flex;
  flex-direction: column;
  gap: 0.45em;
  margin: 0;
  padding: 0.6em;
  list-style: none;
  overflow: hidden;
  flex: 1 1 auto;
  min-height: 0;
}

.standing {
  display: flex;
  align-items: center;
  gap: 0.7em;
  // Rows share the panel's height, shrinking (to a point) when the lobby is big.
  flex: 0 1 5em;
  min-height: 3.4em;
  padding: 0.7em 0.9em;
  border-radius: 0.7em;
  background: rgba(41, 37, 36, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

// A signed-up player's row is drawn on their banner, darkened so the name and numbers read from across the room.
.standing.has-banner {
  background:
    linear-gradient(90deg, rgba(20, 17, 16, 0.6), rgba(20, 17, 16, 0.15) 45%, rgba(20, 17, 16, 0.7) 75%),
    var(--banner) center / cover no-repeat,
    rgba(41, 37, 36, 0.92);
}

.standing.has-banner .name {
  text-shadow: 0 0.08em 0.3em rgba(0, 0, 0, 0.9);
}

.standing.has-banner .meta {
  text-shadow: 0 0.08em 0.25em rgba(0, 0, 0, 0.9);
}
.standing.waiting {
  border-color: rgba(255, 177, 0, 0.55);
}

.rank {
  width: 1.4em;
  text-align: center;
  font-weight: 800;
  font-size: 1.1em;
  color: map-get($custom-colors, 'stone-400');
}

.avatar {
  font-size: 2.4em;
}

.who {
  flex: 1 1 auto;
  min-width: 0;
}

.name {
  font-weight: 800;
  font-size: 1.25em;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

// One line under the name: their title, how many players they picked, and a badge once those picks have scored.
.meta {
  display: flex;
  align-items: center;
  gap: 0.6em;
  margin-top: 0.3em;
  font-size: 0.75em;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
}

.subtitle {
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
  overflow: hidden;
  text-overflow: ellipsis;
}

.pick-count {
  color: map-get($custom-colors, 'stone-300');
}

.goals {
  padding: 0 0.45em;
  border-radius: 0.35em;
  background: #15803d;
  box-shadow: 0 0 0.6em rgba(34, 197, 94, 0.6);
  line-height: 1.6;
  animation: bump 0.9s ease-out;
}

.stats {
  display: flex;
  gap: 0.35em;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 4.2em;
  padding: 0.15em 0;
  border-radius: 0.45em;
  background: rgba(255, 255, 255, 0.07);
}

.stat small {
  font-size: 0.6em;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
}

.stat b {
  font-size: 1.15em;
  font-variant-numeric: tabular-nums;
  animation: bump 0.9s ease-out;
}

.stat.hot {
  background: map-get($custom-colors, 'primary');
  color: map-get($custom-colors, 'stone-900');
  animation: nudge 2s ease-in-out infinite;
}

.stat.hot small {
  color: map-get($custom-colors, 'stone-800');
}

.standing-move {
  transition: transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
}

@keyframes bump {
  0% {
    transform: scale(2);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes nudge {
  50% {
    box-shadow: 0 0 1em rgba(255, 177, 0, 0.7);
  }
}
</style>
