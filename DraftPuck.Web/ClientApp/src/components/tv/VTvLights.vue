<script setup lang="ts">
/** A string of Christmas lights across the top of the TV page, twinkling. Decorative. */
const COLORS = ['#ff3b3b', '#ffd23b', '#3bff7a', '#3bb4ff', '#ff7af5']
const bulbs = Array.from({ length: 36 }, (_, i) => ({ color: COLORS[i % COLORS.length], delay: (i * 0.37) % 2.4 }))
</script>

<template>
  <div class="lights" aria-hidden="true">
    <svg class="wire" viewBox="0 0 1000 30" preserveAspectRatio="none">
      <path
        d="M0 4 Q 14 22 28 4 T 56 4 T 84 4 T 112 4 T 140 4 T 168 4 T 196 4 T 224 4 T 252 4 T 280 4 T 308 4 T 336 4 T 364 4 T 392 4 T 420 4 T 448 4 T 476 4 T 504 4 T 532 4 T 560 4 T 588 4 T 616 4 T 644 4 T 672 4 T 700 4 T 728 4 T 756 4 T 784 4 T 812 4 T 840 4 T 868 4 T 896 4 T 924 4 T 952 4 T 980 4 T 1008 4"
      />
    </svg>
    <span v-for="(bulb, i) in bulbs" :key="i" class="bulb" :style="{ '--bulb': bulb.color, animationDelay: `${bulb.delay}s` }"></span>
  </div>
</template>

<style scoped>
.lights {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.2em;
  display: flex;
  justify-content: space-around;
  align-items: flex-start;
  pointer-events: none;
  z-index: 3;
}

.wire {
  position: absolute;
  inset: 0 0 auto 0;
  width: 100%;
  height: 1.1em;
}

.wire path {
  fill: none;
  stroke: #1f3d2a;
  stroke-width: 2.5;
  vector-effect: non-scaling-stroke;
}

.bulb {
  position: relative;
  margin-top: 0.55em;
  width: 0.55em;
  height: 0.85em;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: var(--bulb);
  box-shadow:
    0 0 0.5em 0.15em var(--bulb),
    0 0 1.4em 0.3em color-mix(in srgb, var(--bulb) 50%, transparent);
  animation: twinkle 2.4s ease-in-out infinite;
}

.bulb::before {
  content: '';
  position: absolute;
  top: -0.22em;
  left: 50%;
  width: 0.32em;
  height: 0.26em;
  transform: translateX(-50%);
  border-radius: 2px;
  background: #3a3a3a;
}

@keyframes twinkle {
  0%,
  100% {
    opacity: 1;
    filter: brightness(1.2);
  }
  50% {
    opacity: 0.35;
    filter: brightness(0.7);
    box-shadow: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bulb {
    animation: none;
  }
}
</style>
