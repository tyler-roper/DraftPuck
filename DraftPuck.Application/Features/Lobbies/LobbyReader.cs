using DraftPuck.Application.Common.QueryExtensions;
using DraftPuck.Application.Features.Lobbies.Members;

namespace DraftPuck.Application.Features.Lobbies;

/// <summary>Reads a lobby as its members see it: every member, their picks, drinks and messages, and former members.</summary>
public static class LobbyReader
{
    /// <summary>The lobby with this join code, or null if there's none.</summary>
    public static async Task<(LobbyEntity Entity, LobbyDto Dto)?> ReadAsync(IDbContext dbContext, IMapper mapper, string code, CancellationToken ct)
    {
        var lobby = await dbContext.Lobbies
            .AsNoTracking()
            .IncludeLobbyDetails()
            .FirstOrDefaultAsync(l => l.JoinCode == code, ct);

        if (lobby == null) return null;

        var lobbyDto = mapper.Map<LobbyDto>(lobby);
        lobbyDto.FormerMembers = await dbContext.LobbyMembers
            .AsNoTracking()
            .Where(m => m.LobbyId == lobby.Id && m.IsRemoved)
            .Select(m => new FormerLobbyMemberDto { Id = m.Id, Name = m.Name })
            .ToListAsync(ct);

        return (lobby, lobbyDto);
    }

    /// <summary>Takes the chat out: it's for members (and a live lobby's watchers).</summary>
    public static void HideMessages(LobbyDto lobby)
    {
        foreach (var member in lobby.Members)
            member.Messages = [];
    }
}
