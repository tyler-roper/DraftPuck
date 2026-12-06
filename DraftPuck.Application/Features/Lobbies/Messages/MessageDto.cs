namespace DraftPuck.Application.Features.Lobbies.Messages;

public class MessageDto
{
    public Guid Id { get; set; }
    public Guid LobbyMemberId { get; set; }
    public string Message { get; set; } = null!;
    public DateTime Sent { get; set; }
    public QuotedFeedItemDto? Quote { get; set; }
}