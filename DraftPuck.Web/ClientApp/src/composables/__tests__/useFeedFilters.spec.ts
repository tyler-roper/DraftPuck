import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useFeedFilters } from '@/composables/useFeedFilters'
import { defaultFeedFilters } from '@/helpers/feedFilters'

describe('useFeedFilters', () => {
  beforeEach(() => localStorage.clear())

  it('shows everything at first', () => {
    const { filters } = useFeedFilters()

    expect(filters.value).toEqual(defaultFeedFilters())
  })

  it('starts from the settings saved on this device', () => {
    localStorage.setItem('feedSettings', JSON.stringify({ games: 'lobby' }))

    const { filters } = useFeedFilters()

    expect(filters.value.games).toBe('lobby')
    expect(filters.value.goals).toBe('all')
  })

  it("starts from the old page's switches when there are no settings yet", () => {
    localStorage.setItem('feedFilters', JSON.stringify({ showPenalties: false }))

    const { filters } = useFeedFilters()

    expect(filters.value.penalties).toBe('off')
  })

  it('saves a change', async () => {
    const { filters } = useFeedFilters()

    filters.value.goals = 'picked'
    await nextTick()

    expect(JSON.parse(localStorage.getItem('feedSettings')!)).toMatchObject({ goals: 'picked', penalties: 'on' })
  })
})
