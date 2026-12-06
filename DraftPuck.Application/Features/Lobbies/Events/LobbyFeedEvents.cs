using System.Linq.Expressions;

namespace DraftPuck.Application.Features.Lobbies.Events;

/// <summary>Which lobby events are in a lobby's feed.</summary>
public static class LobbyFeedEvents
{
    /// <summary>
    /// The lobby's own events, and events for no lobby in particular created in its first 12 hours (a lobby lasts one
    /// NHL day).
    /// </summary>
    public static Expression<Func<LobbyEventEntity, bool>> Of(LobbyEntity lobby)
    {
        var (lobbyId, from, to) = (lobby.Id, lobby.Created, lobby.Created.AddHours(12));
        return e => e.LobbyId == lobbyId || e.LobbyId == null && e.Created >= from && e.Created <= to;
    }
}
