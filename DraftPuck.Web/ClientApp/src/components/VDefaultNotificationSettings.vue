<script setup lang="ts">
import VIcon from '@/components/VIcon.vue'
import VSwitch from '@/components/VSwitch.vue'
import VNotificationPreferenceFields from '@/components/VNotificationPreferenceFields.vue'
import { accountNotificationKeys, lobbyNotificationKeys, type NotificationPreferences } from '@/helpers/notificationSettings'

/**
 * The user's notification settings: the defaults each lobby they join starts with, and the ones that aren't tied to a
 * lobby. The page that shows them saves them.
 */
const preferences = defineModel<NotificationPreferences>('preferences', { required: true })
const applyToActiveLobbies = defineModel<boolean>('applyToActiveLobbies', { required: true })

const isPushAllowedHere = 'Notification' in window && Notification.permission === 'granted'
</script>

<template>
  <div>
    <div v-if="!isPushAllowedHere" class="d-flex align-items-center text-stone-400 mb-3">
      <VIcon icon="info" class="fs-5 me-2" />
      <span class="d-block">Notifications aren't turned on for this device yet. Turn them on from a lobby's <VIcon icon="bell" /> button.</span>
    </div>

    <span class="group-title">Each lobby starts with</span>
    <VNotificationPreferenceFields v-model="preferences" :keys="lobbyNotificationKeys" id-prefix="defaults-lobby" />
    <VSwitch id="applyToActiveLobbies" v-model="applyToActiveLobbies" class="mt-3">Also apply to the lobbies I'm in now</VSwitch>
    <p class="group-note">Change them for one lobby from its <VIcon icon="bell" /> button.</p>

    <span class="group-title">Everywhere</span>
    <VNotificationPreferenceFields v-model="preferences" :keys="accountNotificationKeys" id-prefix="defaults-account" />
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.group-title {
  display: block;
  margin-bottom: 8px;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: map-get($custom-colors, 'stone-400');
}

.group-note {
  margin: 4px 0 24px;
  font-size: 0.8125rem;
  color: map-get($custom-colors, 'stone-500');
}
</style>
