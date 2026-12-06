<script setup lang="ts" generic="K extends NotificationKey">
import { computed } from 'vue'
import VChoiceList from '@/components/VChoiceList.vue'
import type NotificationPreference from '@/enums/notificationPreference'
import { notificationSettings, type NotificationKey } from '@/helpers/notificationSettings'

/**
 * The given notification settings as one list, bound with v-model: each row has an icon, a title, a small Off / Mine /
 * All switch, and a line saying what the current choice means.
 */
const props = defineProps<{
  keys: K[]
  modelValue: Record<K, NotificationPreference>
  /** Keeps the radio ids unique when the page shows more than one list. */
  idPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: Record<K, NotificationPreference>] }>()

const settings = computed(() => notificationSettings.filter((s) => (props.keys as NotificationKey[]).includes(s.key)))
</script>

<template>
  <VChoiceList
    :settings="settings"
    :model-value="modelValue"
    :id-prefix="idPrefix"
    @update:model-value="(value) => emit('update:modelValue', value as Record<K, NotificationPreference>)"
  />
</template>
