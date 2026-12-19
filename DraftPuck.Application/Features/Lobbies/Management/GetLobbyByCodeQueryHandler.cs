using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Lobbies.Picks;

namespace DraftPuck.Application.Features.Lobbies.Management;

public class GetLobbyByCodeQueryHandler(IDbContext dbContext, IMapper mapper) : IRequestHandler<GetLobbyByCodeQuery, LobbyDto>
{
    public async Task<LobbyDto> Handle(GetLobbyByCodeQuery request, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(request.Code))
        {
            throw new BadRequestException("Lobby code is required.");
        }

        var (lobby, lobbyDto) = await LobbyReader.ReadAsync(dbContext, mapper, request.Code, ct) ?? throw new NotFoundException("Lobby not found.");
        lobbyDto.CanManageAllPicks = await PickPermissions.CanManageAllPicksAsync(dbContext, lobby, request.UserId, ct);

        // Anyone with the code can see a lobby before joining (the join form checks names, and finished lobbies show
        // results), but the chat is for members. Joining is announced to the lobby; reading this endpoint isn't.
        var isMember = lobby.LobbyMembers.Any(m => m.UserId == request.UserId && !m.IsRemoved);
        if (!isMember) LobbyReader.HideMessages(lobbyDto);

        return lobbyDto;
    }
}
