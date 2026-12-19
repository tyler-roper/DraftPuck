using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Lobbies;
using DraftPuck.Application.Features.Lobbies.Management;
using DraftPuck.Application.Features.Lobbies.Watching;

namespace DraftPuck.Tests.Application.Lobbies;

/// <summary>A screen watching a lobby without playing in it (the TV page), and what non-members see of a lobby.</summary>
[Collection(DatabaseCollection.Name)]
public class LobbyWatchingTests(DatabaseFixture fixture)
{
    private sealed record Setup(string Code, LobbyMemberEntity Host, Guid EventId);

    /// <summary>A lobby whose host has said something, with one event in its feed.</summary>
    private async Task<Setup> SetupAsync(bool isActive = true)
    {
        await using var db = fixture.CreateContext();
        var (lobby, host) = new Seed(db).Lobby([Seed.NewGameId()], isActive: isActive);
        db.Messages.Add(new MessageEntity { Id = Guid.NewGuid(), LobbyMemberId = host.Id, Message = "Merry Christmas", Sent = DateTime.UtcNow });
        var lobbyEvent = new LobbyEventEntity
        {
            Id = Guid.NewGuid(), LobbyId = lobby.Id, LobbyMemberId = host.Id, LobbyEventType = LobbyEventType.UserJoined,
            Title = "Joined", Text = "x", TimeUtc = DateTime.UtcNow, IsSent = true
        };
        db.LobbyEvents.Add(lobbyEvent);
        await db.SaveChangesAsync();
        return new Setup(lobby.JoinCode, host, lobbyEvent.Id);
    }

    private async Task<WatchedLobbyDto> WatchAsync(string code)
    {
        await using var db = fixture.CreateContext();
        return await new WatchLobbyQueryHandler(db, TestServices.Mapper()).Handle(new WatchLobbyQuery { Code = code }, default);
    }

    private async Task<LobbyDto> GetAsync(string code, Guid userId)
    {
        await using var db = fixture.CreateContext();
        return await new GetLobbyByCodeQueryHandler(db, TestServices.Mapper()).Handle(new GetLobbyByCodeQuery { Code = code, UserId = userId }, default);
    }

    [Fact]
    public async Task AnyoneWithTheCodeCanWatchALiveLobbyWithItsChatAndFeed()
    {
        var s = await SetupAsync();

        var watched = await WatchAsync(s.Code);

        Assert.Equal(s.Code, watched.Lobby.JoinCode);
        Assert.True(watched.Lobby.IsActive);
        Assert.Equal("Merry Christmas", Assert.Single(watched.Lobby.Members.SelectMany(m => m.Messages)).Message);
        Assert.Equal(s.EventId, Assert.Single(watched.Events).Id);
        // Not a member, so it can't manage anything.
        Assert.False(watched.Lobby.CanManageAllPicks);
    }

    [Fact]
    public async Task AnEndedLobbyIsWatchedAsItsPublicResults()
    {
        var s = await SetupAsync(isActive: false);

        var watched = await WatchAsync(s.Code);

        Assert.False(watched.Lobby.IsActive);
        Assert.Single(watched.Lobby.Members);
        Assert.Empty(watched.Lobby.Members.SelectMany(m => m.Messages));
        Assert.Empty(watched.Events);
    }

    [Fact]
    public async Task WatchingAnUnknownLobbyIsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => WatchAsync(Seed.NewJoinCode()));
    }

    [Fact]
    public async Task OnlyMembersGetTheChatWhenFetchingALobby()
    {
        var s = await SetupAsync();

        Assert.Single((await GetAsync(s.Code, s.Host.UserId)).Members.SelectMany(m => m.Messages));
        Assert.Empty((await GetAsync(s.Code, Guid.NewGuid())).Members.SelectMany(m => m.Messages));
    }
}
