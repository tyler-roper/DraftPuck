import { onScopeDispose, ref } from 'vue'

export type TvSound = 'horn' | 'bells' | 'chime'

/**
 * The TV page's sounds, made on the fly (no audio files): a goal horn, sleigh bells for a drink, a chime for a banner.
 * Browsers only play sound after someone interacts with the page, so it's off until the first key press or click on
 * the TV (a remote's OK button counts); M mutes and unmutes after that.
 */
export function useTvSound() {
  const isOn = ref(false)
  let context: AudioContext | undefined

  function onGesture(event: Event) {
    if (event instanceof KeyboardEvent && event.key.toLowerCase() === 'm' && context) {
      isOn.value = !isOn.value
      return
    }
    if (isOn.value) return
    try {
      context ??= new AudioContext()
      context.resume().catch(() => {})
      isOn.value = true
    } catch {
      // No Web Audio here: stay silent.
    }
  }

  window.addEventListener('keydown', onGesture)
  window.addEventListener('pointerdown', onGesture)
  onScopeDispose(() => {
    window.removeEventListener('keydown', onGesture)
    window.removeEventListener('pointerdown', onGesture)
    context?.close().catch(() => {})
  })

  function play(sound: TvSound) {
    if (!isOn.value || !context) return
    try {
      if (sound === 'horn') horn(context)
      else if (sound === 'bells') bells(context)
      else chime(context)
    } catch {
      // A sound is never worth breaking the page for.
    }
  }

  return { isOn, play }
}

/** A tone with an envelope: up over `attack`, held, and down over `release`, ending at start + length. */
function tone(
  ctx: AudioContext,
  destination: AudioNode,
  type: OscillatorType,
  frequency: number,
  start: number,
  length: number,
  volume: number,
  attack = 0.02,
  release = 0.2
) {
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + attack)
  gain.gain.setValueAtTime(volume, start + Math.max(attack, length - release))
  gain.gain.linearRampToValueAtTime(0, start + length)
  oscillator.connect(gain).connect(destination)
  oscillator.start(start)
  oscillator.stop(start + length + 0.05)
}

/** Two long blasts of a low, brassy chord. */
function horn(ctx: AudioContext) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 1100
  filter.connect(ctx.destination)
  const now = ctx.currentTime
  for (const [start, length] of [
    [0, 1.5],
    [1.75, 2.2]
  ])
    for (const frequency of [138.6, 174.6, 207.7, 277.2]) tone(ctx, filter, 'sawtooth', frequency, now + start, length, 0.07, 0.06, 0.35)
}

/** A shake of sleigh bells: bright noise bursts in a jingling rhythm, with a ring on top. */
function bells(ctx: AudioContext) {
  const now = ctx.currentTime
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3

  for (let shake = 0; shake < 8; shake++) {
    const start = now + shake * 0.15 + (shake % 2 ? 0.04 : 0)
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 7000
    filter.Q.value = 1.5
    const gain = ctx.createGain()
    gain.gain.value = 0.5
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(start)
  }
  for (const [offset, frequency] of [
    [0, 2093],
    [0.3, 2637],
    [0.6, 3136]
  ])
    tone(ctx, ctx.destination, 'sine', frequency, now + offset, 0.6, 0.08, 0.005, 0.55)
}

/** Two quick notes. */
function chime(ctx: AudioContext) {
  const now = ctx.currentTime
  tone(ctx, ctx.destination, 'triangle', 1318.5, now, 0.35, 0.12, 0.005, 0.3)
  tone(ctx, ctx.destination, 'triangle', 1975.5, now + 0.14, 0.5, 0.12, 0.005, 0.45)
}
