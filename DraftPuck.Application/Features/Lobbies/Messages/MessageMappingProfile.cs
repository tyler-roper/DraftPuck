namespace DraftPuck.Application.Features.Lobbies.Messages;

public class MessageMappingProfile : Profile
{
    public MessageMappingProfile()
    {
        CreateMap<MessageEntity, MessageDto>()
            .ForMember(d => d.Quote, o => o.MapFrom(m => m.QuotedLobbyEventId != null || m.QuotedGameId != null || m.QuotedMessageId != null
                ? new MessageQuoteDto
                {
                    LobbyEventId = m.QuotedLobbyEventId,
                    GameId = m.QuotedGameId,
                    PlayId = m.QuotedPlayId,
                    MessageId = m.QuotedMessageId
                }
                : null));
    }
}