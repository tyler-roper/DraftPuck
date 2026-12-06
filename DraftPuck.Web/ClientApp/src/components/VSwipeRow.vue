<script setup lang="ts">
import { computed } from 'vue'
import VIcon from '@/components/VIcon.vue'
import { useSwipeAction } from '@/composables/useSwipeAction'

/**
 * A row you swipe left to quote (a feed item, a chat message). The row stays put and clips; its content slides left
 * with the finger, uncovering a quote icon behind it, which turns amber once letting go will quote.
 */
const props = withDefaults(defineProps<{ enabled?: boolean; threshold?: number }>(), { enabled: true, threshold: 64 })
const emit = defineEmits<{ swipe: [] }>()

const { offset, isSwiping, isArmed, handlers } = useSwipeAction(() => emit('swipe'), { threshold: props.threshold })
const listeners = computed(() => (props.enabled ? handlers : {}))
</script>

<template>
  <div class="swipe-row" :class="{ enabled, swiping: isSwiping }" v-on="listeners">
    <span v-if="enabled" class="swipe-hint" :class="{ armed: isArmed }" :style="{ opacity: Math.min(offset / threshold, 1) }" aria-hidden="true">
      <VIcon icon="quote-right" />
    </span>
    <div class="swipe-content" :style="offset ? { transform: `translateX(-${offset}px)` } : undefined">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.swipe-row {
  position: relative;
  overflow: hidden;
}

// Up and down still scrolls the page; sideways is the swipe.
.swipe-row.enabled {
  touch-action: pan-y;
}

.swipe-content {
  position: relative;
  z-index: 1;
  transition: transform 0.2s ease;
}

// While swiping the content follows the finger exactly; let go and it springs back.
.swiping .swipe-content {
  transition: none;
}

.swipe-hint {
  position: absolute;
  right: 18px;
  top: 50%;
  width: 34px;
  height: 34px;
  margin-top: -17px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 14px;
  color: map-get($custom-colors, 'stone-200');
  background: map-get($custom-colors, 'stone-800');
  transition:
    background 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease;
}

.swipe-hint.armed {
  color: map-get($custom-colors, 'stone-900');
  background: map-get($custom-colors, 'primary');
  transform: scale(1.12);
}
</style>
