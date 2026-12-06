using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Games;
using DraftPuck.Application.Features.Lobbies.Events;

namespace DraftPuck.Application.Features.Lobbies.Messages;

public class SendLobbyMessageCommandHandler(IDbContext dbContext, IMediator mediator, IGameCache gameCache) : IRequestHandler<SendLobbyMessageCommand>
{
    public const int MaxMessageLength = 400;

    public async Task Handle(SendLobbyMessageCommand request, CancellationToken ct)
    {
        // The chat box enforces these too, but anyone can call the API directly, and a message is stored, sent to the
        // whole lobby and pushed to phones.
        var text = request.Message?.Trim() ?? "";
        if (text.Length == 0)
            throw new BadRequestException("Message is empty.");
        if (text.Length > MaxMessageLength)
            throw new BadRequestException($"Message exceeds {MaxMessageLength} characters.");

        var lobby = await dbContext.Lobbies
            .Include(l => l.LobbyMembers.Where(lm => !lm.IsRemoved))
            .FirstOrDefaultAsync(l => l.JoinCode == request.Code, ct) ?? throw new NotFoundException("Lobby not found.");

        var sender = lobby.LobbyMembers.FirstOrDefault(lm => lm.UserId == request.UserId)
            ?? throw new NotFoundException("User not found in lobby.");

        if (request.Id is { } id && id != Guid.Empty)
        {
            var existing = await dbContext.Messages.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id, ct);
            // The same message sent again (a retry after a dropped connection): it's already in the chat.
            if (existing?.LobbyMemberId == sender.Id) return;
            if (existing != null) throw new BadRequestException("That message ID is taken.");
        }

        var quote = request.Quote;
        var repliedTo = quote != null ? await ValidateQuoteAsync(lobby, quote, ct) : null;

        var message = new MessageEntity
        {
            Id = request.Id is { } chosen && chosen != Guid.Empty ? chosen : default,
            LobbyMemberId = sender.Id,
            Message = text,
            QuotedLobbyEventId = quote?.LobbyEventId,
            QuotedGameId = quote?.GameId,
            QuotedPlayId = quote?.PlayId,
            QuotedMessageId = quote?.MessageId
        };

        dbContext.Messages.Add(message);
        await dbContext.SaveChangesAsync(ct);

        // Quoting your own message isn't replying to anyone.
        await mediator.Publish(new MessageSentNotification(new(lobby, sender, message, repliedTo == sender.Id ? null : repliedTo)), ct);
    }

    /// <summary>
    /// A quote is one thing: an item from this lobby's feed (one of its lobby events, or a play: the feed shows every game
    /// of the day, not just the lobby's, so any play of a game we're following will do), or a message in its chat.
    /// Returns the member whose message it quotes, for a reply.
    /// </summary>
    private async Task<Guid?> ValidateQuoteAsync(LobbyEntity lobby, MessageQuoteDto quote, CancellationToken ct)
    {
        switch (quote)
        {
            case { LobbyEventId: { } eventId, GameId: null, PlayId: null, MessageId: null }:
                var isInFeed = await dbContext.LobbyEvents.Where(LobbyFeedEvents.Of(lobby)).AnyAsync(e => e.Id == eventId, ct);
                if (!isInFeed) throw new BadRequestException("That feed item isn't in this lobby.");
                return null;

            case { LobbyEventId: null, GameId: { } gameId, PlayId: { } playId, MessageId: null }:
                var game = await gameCache.GetGameByIdAsync(gameId);
                if (game?.Plays.Any(p => p.Id == playId) != true) throw new BadRequestException("That play isn't in the game.");
                return null;

            case { LobbyEventId: null, GameId: null, PlayId: null, MessageId: { } messageId }:
                var author = await dbContext.Messages
                    .Where(m => m.Id == messageId && !m.IsDeleted && m.LobbyMember.LobbyId == lobby.Id)
                    .Select(m => (Guid?)m.LobbyMemberId)
                    .FirstOrDefaultAsync(ct);
                return author ?? throw new BadRequestException("That message isn't in this lobby's chat.");

            default:
                throw new BadRequestException("A quote is a lobby event, a game and one of its plays, or a message.");
        }
    }
}
