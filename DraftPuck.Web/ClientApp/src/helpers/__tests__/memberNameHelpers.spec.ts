import { describe, expect, it } from 'vitest'
import { memberName, memberNameScale } from '@/helpers/memberNameHelpers'

describe('memberNameScale', () => {
  it('keeps ordinary names full size', () => {
    expect(memberNameScale('tyler')).toBe(1)
    expect(memberNameScale('Fourteen Chars')).toBe(1)
  })

  it('shrinks longer names a step, and very long ones further', () => {
    expect(memberNameScale('Hingle McCringleberry')).toBe(0.85)
    expect(memberNameScale('X'.repeat(50))).toBe(0.72)
  })

  it('counts characters, not UTF-16 units, and ignores surrounding spaces', () => {
    expect(memberNameScale('🍺'.repeat(14))).toBe(1)
    expect(memberNameScale('  tyler  ')).toBe(1)
  })
})

describe('memberName', () => {
  const lobby = { members: [{ id: 'm1', name: 'Sam' }], formerMembers: [{ id: 'm2', name: 'Alex' }] } as unknown as Lobby

  it('names current and former members', () => {
    expect(memberName(lobby, 'm1')).toBe('Sam')
    expect(memberName(lobby, 'm2')).toBe('Alex')
  })

  it('is undefined for no one or someone unknown', () => {
    expect(memberName(lobby, undefined)).toBeUndefined()
    expect(memberName(lobby, 'm3')).toBeUndefined()
  })
})
