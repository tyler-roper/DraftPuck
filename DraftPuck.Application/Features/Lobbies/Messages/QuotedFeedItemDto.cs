namespace DraftPuck.Application.Features.Lobbies.Messages;

/// <summary>
/// A feed item quoted in a chat message: a lobby event (<see cref="LobbyEventId"/>), or a game's play
/// (<see cref="GameId"/> and <see cref="PlayId"/>). It's a reference: clients draw the item from the feed they have.
/// </summary>
public class QuotedFeedItemDto
{
    public Guid? LobbyEventId { get; set; }
    public int? GameId { get; set; }
    public int? PlayId { get; set; }
}
