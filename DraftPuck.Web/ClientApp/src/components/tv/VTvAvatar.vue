<script setup lang="ts">
import { computed } from 'vue'
import { memberAvatar } from '@/helpers/recapHelpers'

/** A member's round avatar on the TV page (their picture, or their initial), in a Santa hat at Christmas. */
const props = defineProps<{
  member: Pick<LobbyMember, 'name' | 'avatarPath' | 'isGuest' | 'isBot'>
  hat?: boolean
}>()

const avatar = computed(() => memberAvatar(props.member))
</script>

<template>
  <span class="tv-avatar" :class="{ bot: member.isBot }">
    <span class="face" :style="avatar.style">{{ member.isBot && !avatar.style.backgroundImage ? '🤖' : avatar.initial }}</span>
    <svg v-if="hat" class="hat" viewBox="0 0 64 56" aria-hidden="true">
      <path d="M8 42 C 12 22, 26 6, 46 8 C 54 9, 60 16, 58 30 L 52 31 C 52 22, 46 18, 40 20 C 32 24, 32 34, 34 42 Z" fill="#d42426" />
      <path d="M8 42 C 12 22, 26 6, 46 8 C 40 12, 30 22, 26 42 Z" fill="#a8191b" opacity="0.5" />
      <rect x="3" y="38" width="38" height="13" rx="6.5" fill="#fff" />
      <circle cx="55" cy="33" r="7" fill="#fff" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.tv-avatar {
  position: relative;
  display: inline-block;
  flex: none;
  width: 1em;
  height: 1em;
}

.face {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 0.12em solid map-get($custom-colors, 'stone-0');
  background-color: map-get($custom-colors, 'stone-600');
  background-size: cover;
  background-position: center;
  color: map-get($custom-colors, 'stone-0');
  font-weight: 800;
  // The initial is half the avatar's size.
  font-size: 0.5em;
  line-height: 1;
}

.bot .face {
  background-color: map-get($custom-colors, 'stone-700');
}

.hat {
  position: absolute;
  top: -0.42em;
  left: -0.1em;
  width: 0.95em;
  transform: rotate(-18deg);
  filter: drop-shadow(0 0.04em 0.05em rgba(0, 0, 0, 0.45));
}
</style>
