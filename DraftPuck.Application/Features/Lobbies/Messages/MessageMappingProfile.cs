namespace DraftPuck.Application.Features.Lobbies.Messages;

public class MessageMappingProfile : Profile
{
    public MessageMappingProfile()
    {
        CreateMap<MessageEntity, MessageDto>()
            .ForMember(d => d.Quote, o => o.MapFrom(m => m.QuotedLobbyEventId != null || m.QuotedGameId != null
                ? new QuotedFeedItemDto { LobbyEventId = m.QuotedLobbyEventId, GameId = m.QuotedGameId, PlayId = m.QuotedPlayId }
                : null));
    }
}