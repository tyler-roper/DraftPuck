using DraftPuck.Application.Features.Lobbies.Messages;

namespace DraftPuck.Web.Features.Lobbies;

public class SendLobbyMessageRequestDto
{
    /// <summary>Chosen by the sending device, so it can recognize its own message coming back (optional).</summary>
    public Guid? Id { get; set; }

    public string Message { get; set; } = null!;

    /// <summary>A feed item to quote above the message (optional).</summary>
    public QuotedFeedItemDto? Quote { get; set; }
}
