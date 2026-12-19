<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import VLogo from '@/components/VLogo.vue'

/** Putting a lobby on a TV: type its code (a TV remote's keyboard is enough), and the TV page opens. */
const router = useRouter()
const code = ref('')
const isValid = computed(() => /^[A-Za-z]{4}$/.test(code.value.trim()))

function open() {
  if (!isValid.value) return
  router.push({ name: 'LobbyTv', params: { joinCode: code.value.trim().toUpperCase() } })
}
</script>

<template>
  <div class="tv-start">
    <VLogo class="logo" />
    <form class="card" @submit.prevent="open">
      <h1>Put a lobby on the TV 📺</h1>
      <p>Enter the lobby's code. Everyone keeps playing on their phones; the TV shows the players, the feed and the chat.</p>
      <input
        v-model="code"
        class="code"
        maxlength="4"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        placeholder="CODE"
        autofocus
        aria-label="Lobby code"
      />
      <button class="btn btn-primary fw-bold text-uppercase w-100" type="submit" :disabled="!isValid">Show it</button>
    </form>
  </div>
</template>

<style scoped lang="scss">
@import '@/assets/scss/custom-colors.scss';

.tv-start {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2em;
  padding: 2em;
  font-size: clamp(14px, 1.3vw, 32px);
  background: map-get($custom-colors, 'stone-1000');
  color: map-get($custom-colors, 'stone-0');
}

.logo {
  height: 3em;
}

.card {
  width: min(32em, 100%);
  padding: 2em;
  border-radius: 1em;
  background: map-get($custom-colors, 'stone-900');
  text-align: center;
}

h1 {
  font-size: 1.6em;
  font-weight: 800;
}

p {
  color: map-get($custom-colors, 'stone-400');
}

.code {
  width: 100%;
  margin: 0.5em 0 1em;
  padding: 0.3em;
  border: 0.12em solid map-get($custom-colors, 'stone-600');
  border-radius: 0.4em;
  background: map-get($custom-colors, 'stone-800');
  color: map-get($custom-colors, 'stone-0');
  font-size: 3em;
  font-weight: 800;
  letter-spacing: 0.25em;
  text-align: center;
  text-transform: uppercase;
}

.code:focus {
  outline: none;
  border-color: map-get($custom-colors, 'primary');
}

.btn {
  padding: 0.6em;
  font-size: 1.2em;
}
</style>
