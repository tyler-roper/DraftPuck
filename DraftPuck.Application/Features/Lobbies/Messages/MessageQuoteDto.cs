namespace DraftPuck.Application.Features.Lobbies.Messages;

/// <summary>
/// What a chat message quotes: an item from the lobby's feed, a lobby event (<see cref="LobbyEventId"/>) or a game's play
/// (<see cref="GameId"/> and <see cref="PlayId"/>), or another chat message (<see cref="MessageId"/>, a reply). It's a
/// reference: clients draw the quoted item from the feed and chat they have.
/// </summary>
public class MessageQuoteDto
{
    public Guid? LobbyEventId { get; set; }
    public int? GameId { get; set; }
    public int? PlayId { get; set; }
    public Guid? MessageId { get; set; }
}
