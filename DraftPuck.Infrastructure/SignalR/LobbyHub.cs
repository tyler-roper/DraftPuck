using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace DraftPuck.Infrastructure.SignalR;

[Authorize]
public class LobbyHub(IDbContext dbContext, ILogger<LobbyHub> logger) : Hub
{
    public async Task JoinLobby(string lobbyCode)
    {
        if (!Guid.TryParse(Context.UserIdentifier, out var userId))
            throw new HubException("Unauthorized.");

        var isMember = await dbContext.LobbyMembers
            .AnyAsync(lm => lm.UserId == userId && !lm.IsRemoved && lm.Lobby.JoinCode == lobbyCode, Context.ConnectionAborted);

        if (!isMember)
            throw new HubException("You are not a member of this lobby.");

        await Groups.AddToGroupAsync(Context.ConnectionId, lobbyCode);
        logger.LogDebug("User {userId} joined lobby group {lobbyCode}.", userId, lobbyCode);
    }

    /// <summary>
    /// Subscribes a screen watching a live lobby without playing in it (the TV page) to the lobby's pushes. Anyone with
    /// the join code can watch, as anyone with it can join.
    /// </summary>
    public async Task WatchLobby(string lobbyCode)
    {
        var isLive = await dbContext.Lobbies.AnyAsync(l => l.JoinCode == lobbyCode && l.IsActive, Context.ConnectionAborted);

        if (!isLive)
            throw new HubException("This lobby isn't live.");

        await Groups.AddToGroupAsync(Context.ConnectionId, lobbyCode);
        logger.LogDebug("Connection {connectionId} is watching lobby {lobbyCode}.", Context.ConnectionId, lobbyCode);
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        logger.LogDebug("Connection {connectionId} disconnected. (Reason: {reason})", Context.ConnectionId, exception?.Message ?? "None");
        return base.OnDisconnectedAsync(exception);
    }
}
