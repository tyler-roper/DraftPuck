import { describe, expect, it } from 'vitest'
import { memberBannerUrl } from '@/helpers/bannerHelpers'

const banner = { id: 'b', imagePath: '/banners/fire.png', uniqueIdentifier: 'fire', achievementId: null }

describe('memberBannerUrl', () => {
  it("is a signed-up player's banner", () => {
    expect(memberBannerUrl({ isGuest: false, banner })).toBe('/banners/fire.png')
  })

  it('is nothing for a guest, or a player without a banner', () => {
    expect(memberBannerUrl({ isGuest: true, banner })).toBeUndefined()
    expect(memberBannerUrl({ isGuest: false })).toBeUndefined()
    expect(memberBannerUrl({ isGuest: false, banner: { ...banner, imagePath: '' } })).toBeUndefined()
  })
})
