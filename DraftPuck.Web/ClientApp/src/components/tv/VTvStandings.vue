<script setup lang="ts">
import VTvAvatar from '@/components/tv/VTvAvatar.vue'
import { standingSubtitle } from '@/helpers/recapHelpers'
import type { TvStanding } from '@/helpers/tvHelpers'

/**
 * Everyone in the lobby on the TV: their picks tonight (lit up once they've scored), the drinks they have to hand out,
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
      <li v-for="(standing, i) in standings" :key="standing.member.id" class="standing" :class="{ waiting: standing.toGive > 0 }">
        <span class="rank">{{ i === 0 && standing.given > 0 ? '👑' : i + 1 }}</span>
        <VTvAvatar class="avatar" :member="standing.member" :hat="hats" />
        <div class="who">
          <div class="name">{{ standing.member.name }}</div>
          <div class="subtitle">{{ standingSubtitle(standing.member, undefined) }}</div>
          <div class="picks">
            <span v-for="pick in standing.picks" :key="pick.id" class="pick" :class="{ scored: pick.goals > 0 }">
              {{ pick.name }}<small>{{ pick.team }}</small
              ><b v-if="pick.goals > 0">🚨{{ pick.goals > 1 ? `×${pick.goals}` : '' }}</b>
            </span>
            <span v-if="!standing.picks.length" class="no-picks">No picks yet</span>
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
  flex: 0 1 4.6em;
  min-height: 2.8em;
  padding: 0.4em 0.7em;
  border-radius: 0.7em;
  background: rgba(41, 37, 36, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.06);
  overflow: hidden;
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
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.subtitle {
  font-size: 0.7em;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.subtitle:empty {
  display: none;
}

.picks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25em;
  margin-top: 0.2em;
  height: 1.35em;
  overflow: hidden;
}

.pick {
  padding: 0 0.4em;
  border-radius: 0.35em;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.75em;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.pick small {
  margin-left: 0.3em;
  font-size: 0.8em;
  color: map-get($custom-colors, 'stone-400');
}

.pick.scored {
  background: #15803d;
  box-shadow: 0 0 0.6em rgba(34, 197, 94, 0.6);
}

.pick.scored small {
  color: #dcfce7;
}

.pick b {
  margin-left: 0.25em;
}

.no-picks {
  font-size: 0.75em;
  color: map-get($custom-colors, 'stone-500');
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
