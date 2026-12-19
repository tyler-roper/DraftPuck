using DraftPuck.Application.Features.Lobbies.Events;

namespace DraftPuck.Application.Features.Lobbies.Watching;

public class WatchedLobbyDto
{
    public LobbyDto Lobby { get; set; } = null!;

    /// <summary>The lobby's feed events, oldest first. Empty once the lobby has ended.</summary>
    public List<LobbyEventDto> Events { get; set; } = [];
}
