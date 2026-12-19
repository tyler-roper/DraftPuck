/** The banner a member's row is drawn on: their chosen banner, unless they're a guest (guests have none of their own). */
export function memberBannerUrl(member: Pick<LobbyMember, 'isGuest' | 'banner'>): string | undefined {
  return !member.isGuest && member.banner?.imagePath ? member.banner.imagePath : undefined
}
