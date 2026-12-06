namespace DraftPuck.Application.Features.Lobbies.Messages;

public class SendLobbyMessageCommand : IRequest
{
    /// <summary>
    /// The message's ID, chosen by the sending device. That device shows the message as soon as it's typed and
    /// recognizes it by this ID when the lobby's push comes back; the sender's other devices add it like any other.
    /// Optional: the database picks one when it's missing.
    /// </summary>
    public Guid? Id { get; set; }

    public string Message { get; set; } = null!;

    /// <summary>A feed item from this lobby's feed to quote above the message (optional).</summary>
    public QuotedFeedItemDto? Quote { get; set; }

    public string Code { get; set; } = null!;
    public Guid UserId { get; set; }
}