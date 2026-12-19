namespace DraftPuck.Application.Features.Lobbies.Watching;

/// <summary>
/// Everything a screen watching a lobby shows (its TV page): the lobby with its chat, and its feed events. Anyone with
/// the join code can watch a live lobby without joining it, the way anyone with the code can join it.
/// </summary>
public class WatchLobbyQuery : IRequest<WatchedLobbyDto>
{
    public string Code { get; set; } = null!;
}
