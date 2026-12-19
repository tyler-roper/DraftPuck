import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useTvSound } from '@/composables/useTvSound'

/** Just enough of Web Audio to count what gets played. */
class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  currentTime = 0
  sampleRate = 8000
  destination = {}
  oscillators = 0
  resume = vi.fn(async () => {})
  close = vi.fn(async () => {})
  constructor() {
    FakeAudioContext.instances.push(this)
  }
  private node() {
    const node = { connect: () => node, start: () => {}, stop: () => {}, frequency: { value: 0 }, Q: { value: 0 }, type: '', buffer: null as unknown }
    return node
  }
  createOscillator() {
    this.oscillators++
    return this.node()
  }
  createGain() {
    return { ...this.node(), gain: { value: 0, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} } }
  }
  createBiquadFilter() {
    return this.node()
  }
  createBufferSource() {
    return this.node()
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) }
  }
}

describe('useTvSound', () => {
  let scope: ReturnType<typeof effectScope>
  const create = () => {
    scope = effectScope()
    return scope.run(() => useTvSound())!
  }

  beforeEach(() => {
    FakeAudioContext.instances = []
    vi.stubGlobal('AudioContext', FakeAudioContext)
  })

  afterEach(() => {
    scope?.stop()
    vi.unstubAllGlobals()
  })

  it('stays silent until someone presses a key or clicks, then plays', () => {
    const sound = create()
    sound.play('horn')
    expect(FakeAudioContext.instances).toHaveLength(0)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(sound.isOn.value).toBe(true)

    sound.play('horn')
    sound.play('bells')
    sound.play('chime')
    expect(FakeAudioContext.instances[0].oscillators).toBeGreaterThan(0)
  })

  it('mutes and unmutes with M', () => {
    const sound = create()
    window.dispatchEvent(new Event('pointerdown'))
    const before = FakeAudioContext.instances[0].oscillators

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }))
    sound.play('horn')
    expect(sound.isOn.value).toBe(false)
    expect(FakeAudioContext.instances[0].oscillators).toBe(before)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'M' }))
    expect(sound.isOn.value).toBe(true)
  })

  it('stays silent where there is no Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined)
    const sound = create()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(sound.isOn.value).toBe(false)
    expect(() => sound.play('horn')).not.toThrow()
  })

  it('stops listening and closes the audio when its component goes away', () => {
    const sound = create()
    window.dispatchEvent(new Event('pointerdown'))
    scope.stop()
    expect(FakeAudioContext.instances[0].close).toHaveBeenCalled()

    sound.isOn.value = false
    window.dispatchEvent(new Event('pointerdown'))
    expect(sound.isOn.value).toBe(false)
  })
})
