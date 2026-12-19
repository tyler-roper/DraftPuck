<script setup lang="ts">
import { snowflakes } from '@/helpers/tvHelpers'

/** Snow falling gently over the whole TV page, behind everything that matters. Decorative. */
const flakes = snowflakes()
</script>

<template>
  <div class="snow" aria-hidden="true">
    <span
      v-for="(flake, i) in flakes"
      :key="i"
      class="flake"
      :style="{
        left: `${flake.left}%`,
        width: `${flake.size}px`,
        height: `${flake.size}px`,
        opacity: flake.opacity,
        animationDuration: `${flake.durationS}s, ${flake.durationS / 3}s`,
        animationDelay: `${flake.delayS}s, ${flake.delayS}s`,
        '--sway': `${flake.sway}px`
      }"
    ></span>
  </div>
</template>

<style scoped>
.snow {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 1;
}

.flake {
  position: absolute;
  top: -30px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff 0%, rgba(255, 255, 255, 0.85) 45%, rgba(255, 255, 255, 0) 70%);
  animation-name: fall, sway;
  animation-timing-function: linear, ease-in-out;
  animation-iteration-count: infinite;
  animation-direction: normal, alternate;
  will-change: transform;
}

@keyframes fall {
  to {
    top: 105vh;
  }
}

@keyframes sway {
  from {
    transform: translateX(calc(var(--sway) * -1));
  }
  to {
    transform: translateX(var(--sway));
  }
}

@media (prefers-reduced-motion: reduce) {
  .snow {
    display: none;
  }
}
</style>
