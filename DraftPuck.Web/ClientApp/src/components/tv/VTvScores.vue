<script setup lang="ts">
import GameState from '@/enums/gameState'
import { formatGameClock } from '@/helpers/gameHelpers'
import { isCriticalMoment, powerPlayLabel } from '@/helpers/scoreboard'
import { lightTeamLogoUrl } from '@/helpers/teamLogos'

/**
 * The lobby's games across the TV page, one line each ("BOS 1 – 2 NJD") with the clock under it. Cards wrap onto
 * another line when there are more games than fit. A score that changes pops.
 */
defineProps<{ games: Game[] }>()

const isLive = (game: Game) => game.gameState === GameState.Live
const hasStarted = (game: Game) => game.gameState !== GameState.Upcoming
const hasAdvantage = (game: Game, team: GameTeam) =>
  isLive(game) && game.homeTeam.strength !== game.awayTeam.strength && team.strength === Math.max(game.homeTeam.strength, game.awayTeam.strength)
</script>

<template>
  <div class="tv-scores">
    <div
      v-for="game in games"
      :key="game.id"
      class="game"
      :class="{ live: isLive(game), final: game.gameState === GameState.Final, critical: isCriticalMoment(game) }"
    >
      <div class="line">
        <span class="team away">
          <img :src="lightTeamLogoUrl(game.awayTeam)" :alt="game.awayTeam.abbreviation" />
          <span class="abbr">{{ game.awayTeam.abbreviation }}</span>
          <span v-if="hasAdvantage(game, game.awayTeam)" class="pp">{{ powerPlayLabel(game) }}</span>
        </span>
        <span class="result">
          <template v-if="hasStarted(game)">
            <span :key="game.awayTeam.score" class="score">{{ game.awayTeam.score }}</span>
            <span class="dash">–</span>
            <span :key="game.homeTeam.score" class="score">{{ game.homeTeam.score }}</span>
          </template>
          <span v-else class="at">@</span>
        </span>
        <span class="team home">
          <span v-if="hasAdvantage(game, game.homeTeam)" class="pp">{{ powerPlayLabel(game) }}</span>
          <span class="abbr">{{ game.homeTeam.abbreviation }}</span>
          <img :src="lightTeamLogoUrl(game.homeTeam)" :alt="game.homeTeam.abbreviation" />
        </span>
      </div>
      <div class="clock">
        <span v-if="isLive(game)" class="dot"></span>
        {{ formatGameClock(game) }}
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.tv-scores {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6em;
  padding: 0 1.2em;
}

.game {
  flex: none;
  padding: 0.4em 0.9em 0.35em;
  border-radius: 0.6em;
  background: rgba(28, 25, 23, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.game.live {
  border-color: rgba(220, 53, 69, 0.6);
}

.game.critical {
  animation: critical 1.6s ease-in-out infinite;
}

.game.final {
  opacity: 0.65;
}

.line {
  display: flex;
  align-items: center;
  gap: 0.6em;
  font-weight: 800;
  font-size: 1.15em;
  line-height: 1.4;
  white-space: nowrap;
}

.team {
  display: flex;
  align-items: center;
  gap: 0.35em;
}

.team img {
  width: 1.4em;
  height: 1.4em;
  object-fit: contain;
}

.abbr {
  letter-spacing: 0.05em;
}

.result {
  display: flex;
  align-items: center;
  gap: 0.3em;
  font-size: 1.15em;
  font-variant-numeric: tabular-nums;
}

.dash,
.at {
  color: map-get($custom-colors, 'stone-500');
}

.pp {
  padding: 0 0.35em;
  border-radius: 0.3em;
  background: map-get($custom-colors, 'primary');
  color: map-get($custom-colors, 'stone-900');
  font-size: 0.65em;
  line-height: 1.6;
}

.score {
  display: inline-block;
  animation: pop 0.9s ease-out;
}

.clock {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  font-size: 0.8em;
  font-weight: 700;
  color: map-get($custom-colors, 'stone-400');
  text-transform: uppercase;
  white-space: nowrap;
}

.live .clock {
  color: map-get($custom-colors, 'stone-100');
}

.dot {
  width: 0.6em;
  height: 0.6em;
  border-radius: 50%;
  background: #ff3b3b;
  animation: blink 1.2s ease-in-out infinite;
}

@keyframes pop {
  0% {
    transform: scale(2.2);
    color: map-get($custom-colors, 'primary');
  }
  100% {
    transform: scale(1);
  }
}

@keyframes blink {
  50% {
    opacity: 0.25;
  }
}

@keyframes critical {
  50% {
    box-shadow: 0 0 1.2em rgba(255, 59, 59, 0.65);
  }
}
</style>
