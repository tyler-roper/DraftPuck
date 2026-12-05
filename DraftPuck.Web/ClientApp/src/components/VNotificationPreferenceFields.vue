<script setup lang="ts" generic="K extends NotificationKey">
import { computed } from 'vue'
import VIcon from '@/components/VIcon.vue'
import NotificationPreference from '@/enums/notificationPreference'
import { notificationSettings, notificationSummary, type NotificationKey } from '@/helpers/notificationSettings'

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

const valueOf = (key: NotificationKey) => props.modelValue[key as K]
const id = (key: NotificationKey, suffix: string | number) => `${props.idPrefix}-${key}-${suffix}`

function select(key: NotificationKey, value: NotificationPreference) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
</script>

<template>
  <div class="settings">
    <div v-for="setting in settings" :key="setting.key" class="setting" :class="{ off: valueOf(setting.key) === NotificationPreference.None }">
      <span class="icon" aria-hidden="true"><VIcon :icon="setting.icon" prefix="sr" /></span>
      <span :id="id(setting.key, 'title')" class="title">{{ setting.title }}</span>
      <div class="choices" role="radiogroup" :aria-labelledby="id(setting.key, 'title')">
        <template v-for="option in setting.options" :key="option.value">
          <input
            :id="id(setting.key, option.value)"
            type="radio"
            class="visually-hidden"
            :name="id(setting.key, 'choice')"
            :checked="valueOf(setting.key) === option.value"
            @change="select(setting.key, option.value)"
          />
          <label :for="id(setting.key, option.value)" :class="{ 'is-off': option.value === NotificationPreference.None }">{{ option.label }}</label>
        </template>
      </div>
      <span class="summary">{{ notificationSummary(setting, valueOf(setting.key)) }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.settings {
  border-radius: 12px;
  overflow: hidden;
  background: map-get($custom-colors, 'stone-900');
  border: 1px solid map-get($custom-colors, 'stone-700');
}

// Icon, title and switch on one line; what the choice means underneath, as wide as the row allows.
.setting {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas:
    'icon title choices'
    'icon summary summary';
  column-gap: 12px;
  row-gap: 2px;
  align-items: center;
  padding: 12px 14px;
}

.setting + .setting {
  border-top: 1px solid map-get($custom-colors, 'stone-800');
}

.icon {
  grid-area: icon;
  align-self: start;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  font-size: 1.1rem;
  background: map-get($custom-colors, 'stone-800');
  color: map-get($custom-colors, 'primary');
  transition: color 0.15s ease;
}

.title {
  grid-area: title;
  min-width: 0;
  font-weight: bold;
  line-height: 1.2;
  color: map-get($custom-colors, 'stone-0');
}

.summary {
  grid-area: summary;
  font-size: 0.8125rem;
  line-height: 1.35;
  color: map-get($custom-colors, 'stone-400');
}

// A setting that's off fades back, so what you'll hear about stands out at a glance.
.setting.off .icon {
  color: map-get($custom-colors, 'stone-500');
}

.setting.off .summary {
  color: map-get($custom-colors, 'stone-500');
}

.choices {
  grid-area: choices;
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: map-get($custom-colors, 'stone-1000');
}

.choices label {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  color: map-get($custom-colors, 'stone-400');
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.choices input:checked + label {
  background: map-get($custom-colors, 'primary');
  color: map-get($custom-colors, 'stone-1000');
}

// "Off", when chosen, is a quiet grey rather than the bright "on" colour.
.choices input:checked + label.is-off {
  background: map-get($custom-colors, 'stone-700');
  color: map-get($custom-colors, 'stone-0');
}

.choices input:focus-visible + label {
  outline: 2px solid map-get($custom-colors, 'primary');
  outline-offset: 1px;
}
</style>
