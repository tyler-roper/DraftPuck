namespace DraftPuck.Application.Features.Lobbies.Members;

/// <summary>
/// Someone no longer in the lobby (removed by the host, left, or merged into their original spot). Only their name, so
/// the feed can still say who did what before they went.
/// </summary>
public class FormerLobbyMemberDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = null!;
}
