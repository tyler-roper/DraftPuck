import { describe, expect, it } from 'vitest'
import { feedQuoteCard, isReplyTo, messageQuoteCard, quoteForDraft, quoteTarget } from '@/helpers/chatQuotes'
import FeedItem from '@/models/feedItem'
import MessageViewModel from '@/models/messageViewModel'
import LobbyEventType from '@/enums/lobbyEventType'

const sent = new Date(2026, 11, 5, 21, 38)
const sam = { id: 'sam-member', userId: 'sam-user', name: 'Sam', messages: [{ id: 'm1', lobbyMemberId: 'sam-member', message: 'Oilers in 5', sent }] }
const max = { id: 'max-member', userId: 'max-user', name: 'Max', messages: [] as Message[] }
const samsMessage = new MessageViewModel(sam as unknown as LobbyMember, sam.messages[0])

const drinkItem = FeedItem.fromLobbyEvent({
  id: 'e1',
  timeUtc: sent,
  title: 'Drink Awarded',
  text: '<strong>Sam</strong> earned a drink.',
  lobbyEventType: LobbyEventType.DrinkAwarded
} as LobbyEvent)

describe('quoteForDraft', () => {
  it('refers to a feed item by its event or play, and to a message by its ID', () => {
    expect(quoteForDraft({ feedItem: drinkItem })).toEqual({ lobbyEventId: 'e1' })
    expect(quoteForDraft({ message: samsMessage })).toEqual({ messageId: 'm1' })
  })
})

describe('isReplyTo', () => {
  const reply = (from: string, messageId: string) => ({ lobbyMemberId: from, quote: { messageId } })

  it('is a reply to you when it quotes one of your messages', () => {
    expect(isReplyTo(reply('max-member', 'm1'), sam)).toBe(true)
  })

  it("isn't when it quotes someone else's message, a feed item, or nothing", () => {
    expect(isReplyTo(reply('max-member', 'm1'), max)).toBe(false)
    expect(isReplyTo({ lobbyMemberId: 'max-member', quote: { lobbyEventId: 'e1' } }, sam)).toBe(false)
    expect(isReplyTo({ lobbyMemberId: 'max-member' }, sam)).toBe(false)
  })

  it("isn't when you quote yourself", () => {
    expect(isReplyTo(reply('sam-member', 'm1'), sam)).toBe(false)
  })
})

describe('quote cards', () => {
  it('shows a feed item as the feed does, in its colour', () => {
    expect(feedQuoteCard(drinkItem)).toEqual({ title: 'Drink Awarded · 9:38 PM', html: '<strong>Sam</strong> earned a drink.', accent: '#ffb100' })
  })

  it("shows a message by who wrote it, and your own as You, in amber: it's a reply to you", () => {
    expect(messageQuoteCard(samsMessage, 'max-user')).toMatchObject({ title: 'Sam · 9:38 PM', html: 'Oilers in 5', accent: '#a8a29e' })
    expect(messageQuoteCard(samsMessage, 'sam-user')).toMatchObject({ title: 'You · 9:38 PM', accent: '#ffb100' })
  })

  it('says who you are replying to while writing', () => {
    expect(messageQuoteCard(samsMessage, 'max-user', true).title).toBe('Replying to Sam')
    expect(messageQuoteCard(samsMessage, 'sam-user', true).title).toBe('Replying to yourself')
  })

  it("escapes a message's text, which people typed", () => {
    const sneaky = new MessageViewModel(sam as unknown as LobbyMember, {
      id: 'm2',
      lobbyMemberId: 'sam-member',
      message: '<img src=x onerror=alert(1)>',
      sent
    })
    expect(messageQuoteCard(sneaky, 'max-user').html).toBe('&lt;img src=x onerror=alert(1)&gt;')
  })
})

describe('quoteTarget', () => {
  it('finds a quoted message in the chat and a quoted item in the feed', () => {
    expect(quoteTarget({ messageId: 'm1' })).toEqual({ messageId: 'm1' })
    expect(quoteTarget({ gameId: 10, playId: 7 })).toEqual({ feedKey: 'play-10-7' })
    expect(quoteTarget({})).toBeUndefined()
  })
})
