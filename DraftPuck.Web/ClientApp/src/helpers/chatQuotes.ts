import { format } from 'date-fns'
import type FeedItem from '@/models/feedItem'
import type MessageViewModel from '@/models/messageViewModel'
import { quoteOf, quotedFeedKey } from '@/helpers/feedHelpers'
import { feedAccentColor } from '@/helpers/feedItemStyles'
import { escapeHtml } from '@/helpers/htmlHelpers'

/** What the message being written quotes: an item from the feed, or a message it replies to. */
export type DraftQuote = { feedItem: FeedItem; message?: never } | { message: MessageViewModel; feedItem?: never }

/** How the message being sent refers to what it quotes. */
export function quoteForDraft(draft: DraftQuote): MessageQuote | undefined {
  if (draft.feedItem) return quoteOf(draft.feedItem)
  return draft.message.id ? { messageId: draft.message.id } : undefined
}

/**
 * Whether a message replies to this member: it quotes one of their messages (and isn't their own). A reply counts as
 * a mention.
 */
export function isReplyTo(message: Pick<Message, 'lobbyMemberId' | 'quote'>, member: Pick<LobbyMember, 'id' | 'messages'>): boolean {
  const quotedId = message.quote?.messageId
  return !!quotedId && message.lobbyMemberId !== member.id && member.messages.some((m) => m.id === quotedId)
}

/** What a quote card shows: a small title line, the quoted text (HTML, already escaped) and its colour. */
export interface QuoteCard {
  title: string
  html: string
  accent: string
}

const YOURS = '#ffb100' // amber, like a mention of you
const SOMEONE_ELSES = '#a8a29e'

/** A quoted feed item: its title and time, its text, in its team's or event's colour. */
export function feedQuoteCard(item: FeedItem): QuoteCard {
  return { title: `${item.title} · ${format(item.time, 'p')}`, html: item.text, accent: feedAccentColor(item) }
}

/**
 * A quoted message: who wrote it ("You" for your own, in amber: someone's replying to you) and what they said.
 * @param isDraft Above the chat box, while writing the reply ("Replying to Sam").
 */
export function messageQuoteCard(message: MessageViewModel, currentUserId: string | undefined, isDraft = false): QuoteCard {
  const isYours = message.lobbyMemberUserId === currentUserId
  const who = isYours ? 'You' : message.lobbyMemberName
  return {
    title: isDraft ? `Replying to ${isYours ? 'yourself' : who}` : `${who} · ${format(message.sent, 'p')}`,
    html: escapeHtml(message.message),
    accent: isYours && !isDraft ? YOURS : SOMEONE_ELSES
  }
}

/** Where a quote lives, to find it again: a message in the chat, or an item in the feed (by its feed key). */
export function quoteTarget(quote: MessageQuote): { messageId: string } | { feedKey: string } | undefined {
  if (quote.messageId) return { messageId: quote.messageId }
  const feedKey = quotedFeedKey(quote)
  return feedKey ? { feedKey } : undefined
}
