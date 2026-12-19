using DraftPuck.Web.RateLimiting;
using DraftPuck.Application.Features.Lobbies.Recap;
using Microsoft.AspNetCore.RateLimiting;
using DraftPuck.Application.Features.Lobbies;
using DraftPuck.Application.Features.Lobbies.Drinks;
using DraftPuck.Application.Features.Lobbies.Events;
using DraftPuck.Application.Features.Lobbies.Management;
using DraftPuck.Application.Features.Lobbies.Members;
using DraftPuck.Application.Features.Lobbies.Messages;
using DraftPuck.Application.Features.Lobbies.Picks;
using DraftPuck.Application.Features.Lobbies.Watching;
using DraftPuck.Application.Features.Users;

namespace DraftPuck.Web.Features.Lobbies;

public class LobbiesController(IMediator mediator) : BaseController()
{
    [HttpPost]
    public async Task<IActionResult> CreateLobby(CreateLobbyRequestDto request)
    {
        var command = new CreateLobbyCommand()
        {
            CreatorUserId = CurrentUserId,
            IsBotAutoPickingEnabled = request.IsBotAutoPickingEnabled,
            Bots = request.Bots,
            GameIds = request.GameIds,
            Name = request.Name,
            PicksPerTeam = request.PicksPerTeam,
            JoinCode = request.JoinCode
        };

        var lobbyDto = await mediator.Send(command);
        return Created($"/api/lobbies/{lobbyDto.Id}", lobbyDto);
    }

    /// <summary>The caller's lobbies, newest first; with ?active=true only the live ones.</summary>
    [HttpGet]
    public async Task<IActionResult> GetLobbiesForCurrentUser([FromQuery] bool active = false)
    {
        var query = new GetLobbiesByUserQuery() { UserId = CurrentUserId, ActiveOnly = active };
        var lobbyDtos = await mediator.Send(query);
        return Ok(lobbyDtos);
    }

    [HttpGet("{code}")]
    public async Task<ActionResult<LobbyDto>> GetLobbyByCode(string code)
    {
        var query = new GetLobbyByCodeQuery { Code = code, UserId = CurrentUserId };
        var lobbyDto = await mediator.Send(query);
        return Ok(lobbyDto);
    }

    /// <summary>The lobby's end-of-night awards (best pick, bartender, thirstiest, ice cold).</summary>
    [HttpGet("{code}/recap")]
    public async Task<ActionResult<LobbyRecapDto>> GetRecap(string code) =>
        Ok(await mediator.Send(new GetLobbyRecapQuery { Code = code }));

    [HttpGet("{id}/events")]
    public async Task<IActionResult> GetLobbyEventsById(Guid id)
    {
        var query = new GetLobbyEventsQuery { LobbyId = id, UserId = CurrentUserId };
        var events = await mediator.Send(query);
        return Ok(events);
    }

    /// <summary>A live lobby, its chat and its feed, for a screen watching it without playing (the TV page).</summary>
    [HttpGet("{code}/watch")]
    public async Task<ActionResult<WatchedLobbyDto>> WatchLobby(string code) =>
        Ok(await mediator.Send(new WatchLobbyQuery { Code = code }));

    [HttpPost("{code}/join")]
    public async Task<ActionResult<LobbyDto>> JoinLobbyByCode(string code, JoinLobbyRequestDto request)
    {
        var command = new JoinLobbyCommand()
        {
            Name = request.Name,
            IsBot = request.IsBot,
            BotPickStyle = request.BotPickStyle,
            Code = code,
            UserId = CurrentUserId
        };

        var lobbyDto = await mediator.Send(command);
        return Ok(lobbyDto);
    }

    [HttpPost("{code}/pick")]
    public async Task<ActionResult<LobbyMemberPickDto>> MakePick(string code, MakePickRequestDto request)
    {
        var command = new MakePickCommand()
        {
            GameId = request.GameId,
            LobbyMemberId = request.LobbyMemberId,
            PlayerId = request.PlayerId,
            TeamId = request.TeamId,
            Code = code,
            UserId = CurrentUserId
        };

        var pickDto = await mediator.Send(command);
        return Ok(pickDto);
    }

    [HttpPost("{code}/drink/{drinkId}/assign")]
    public async Task<ActionResult<DrinkDto>> AssignDrink(string code, Guid drinkId, AssignDrinkRequestDto request)
    {
        var command = new AssignDrinkCommand
        {
            Code = code,
            DrinkId = drinkId,
            RecipientLobbyMemberId = request.RecipientLobbyMemberId,
            AssignerUserId = CurrentUserId,
            Message = request.Message
        };
        var drinkDto = await mediator.Send(command);
        return Ok(drinkDto);
    }

    [HttpPost("{code}/changeName")]
    public async Task<IActionResult> ChangeName(string code, ChangeLobbyNameRequestDto request)
    {
        var command = new ChangeNameCommand
        {
            Code = code,
            NewName = request.NewName,
            UserId = CurrentUserId
        };
        await mediator.Send(command);
        return NoContent();
    }

    [HttpDelete("{code}/member/{lobbyMemberId}")]
    public async Task<IActionResult> RemoveLobbyMember(string code, Guid lobbyMemberId)
    {
        var command = new RemoveLobbyMemberCommand
        {
            Code = code,
            LobbyMemberId = lobbyMemberId,
            RequesterUserId = CurrentUserId
        };
        await mediator.Send(command);
        return NoContent();
    }

    /// <summary>The host merges a duplicate spot (the same guest, joined again) into their original one.</summary>
    [HttpPost("{code}/member/{originalMemberId}/merge")]
    public async Task<IActionResult> MergeLobbyMembers(string code, Guid originalMemberId, MergeLobbyMembersRequestDto request)
    {
        var command = new MergeLobbyMembersCommand
        {
            Code = code,
            OriginalMemberId = originalMemberId,
            DuplicateMemberId = request.DuplicateMemberId,
            RequesterUserId = CurrentUserId
        };
        await mediator.Send(command);
        return NoContent();
    }

    [HttpDelete("{code}/pick/{pickId}")]
    public async Task<IActionResult> RemovePick(string code, Guid pickId)
    {
        var command = new RemovePickCommand
        {
            Code = code,
            PickId = pickId,
            UserId = CurrentUserId
        };
        await mediator.Send(command);
        return NoContent();
    }

    [EnableRateLimiting(RateLimits.Chat)]
    [HttpPost("{code}/message")]
    public async Task<IActionResult> SendMessage(string code, SendLobbyMessageRequestDto request)
    {
        var command = new SendLobbyMessageCommand()
        {
            Id = request.Id,
            Message = request.Message,
            Quote = request.Quote,
            Code = code,
            UserId = CurrentUserId
        };

        await mediator.Send(command);
        return NoContent();
    }

    [HttpGet("{code}/member/me/notificationPreferences")]
    public async Task<ActionResult<LobbyNotificationPreferencesDto>> GetNotificationPreferences(string code)
        => Ok(await mediator.Send(new GetLobbyNotificationPreferencesQuery { Code = code, UserId = CurrentUserId }));

    [HttpPut("{code}/member/me/notificationPreferences")]
    public async Task<ActionResult<LobbyNotificationPreferencesDto>> UpdateNotificationPreferences(string code, UpdateLobbyNotificationPreferencesRequestDto request)
        => Ok(await mediator.Send(new UpdateLobbyNotificationPreferencesCommand
        {
            Code = code,
            UserId = CurrentUserId,
            DrinkReceivedNotificationPreference = request.DrinkReceivedNotificationPreference,
            DrinkAwardedNotificationPreference = request.DrinkAwardedNotificationPreference,
            ChatNotificationPreference = request.ChatNotificationPreference,
            PickingStartedNotificationPreference = request.PickingStartedNotificationPreference
        }));

    [HttpDelete("{code}/member/me")]
    public async Task<IActionResult> LeaveLobby(string code)
    {
        var command = new LeaveLobbyCommand
        {
            Code = code,
            UserId = CurrentUserId
        };

        await mediator.Send(command);
        return NoContent();
    }
}