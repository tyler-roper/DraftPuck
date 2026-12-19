using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Lobbies.Events;

namespace DraftPuck.Application.Features.Lobbies.Watching;

public class WatchLobbyQueryHandler(IDbContext dbContext, IMapper mapper) : IRequestHandler<WatchLobbyQuery, WatchedLobbyDto>
{
    public async Task<WatchedLobbyDto> Handle(WatchLobbyQuery request, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(request.Code))
        {
            throw new BadRequestException("Lobby code is required.");
        }

        var (lobby, lobbyDto) = await LobbyReader.ReadAsync(dbContext, mapper, request.Code, ct) ?? throw new NotFoundException("Lobby not found.");

        // Once it has ended, a lobby is its public results: no chat or feed. The watching page moves to those.
        if (!lobby.IsActive)
        {
            LobbyReader.HideMessages(lobbyDto);
            return new WatchedLobbyDto { Lobby = lobbyDto };
        }

        var events = await dbContext.LobbyEvents
            .Where(LobbyFeedEvents.Of(lobby))
            .OrderBy(e => e.TimeUtc)
            .AsNoTracking()
            .ToListAsync(ct);

        return new WatchedLobbyDto { Lobby = lobbyDto, Events = mapper.Map<List<LobbyEventDto>>(events) };
    }
}
