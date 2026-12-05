namespace DraftPuck.Application.Features.Lobbies.Members;

public class LobbyMappingProfile : Profile
{
    public LobbyMappingProfile()
    {
        CreateMap<LobbyEntity, LobbyDto>()
            .ForMember(dest => dest.Members, opt => opt.MapFrom(src => src.LobbyMembers))
            .ForMember(dest => dest.CanManageAllPicks, opt => opt.Ignore()) // depends on the viewer; set by GetLobbyByCodeQueryHandler
            .ForMember(dest => dest.FormerMembers, opt => opt.Ignore()); // removed members aren't loaded; set by GetLobbyByCodeQueryHandler
    }
}