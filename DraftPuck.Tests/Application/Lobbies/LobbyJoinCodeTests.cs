using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Lobbies;
using DraftPuck.Application.Features.Lobbies.Management;
using System.ComponentModel.DataAnnotations;

namespace DraftPuck.Tests.Application.Lobbies;

/// <summary>Lobby codes: random by default; an admin can choose one (XMAS for the party).</summary>
[Collection(DatabaseCollection.Name)]
public class LobbyJoinCodeTests(DatabaseFixture fixture)
{
    private readonly IMediator _mediator = Substitute.For<IMediator>();

    /// <summary>A code no other test uses, so runs against the same database don't collide.</summary>
    private static string UnusedCode() => new(Enumerable.Range(0, 4).Select(_ => (char)('A' + Random.Shared.Next(26))).ToArray());

    private async Task<UserEntity> AccountAsync(bool isAdmin)
    {
        await using var db = fixture.CreateContext();
        return await SeedAccounts.AccountAsync(db, isAdmin: isAdmin);
    }

    private async Task<LobbyDto> CreateAsync(Guid creatorId, string? code = null)
    {
        await using var db = fixture.CreateContext();
        return await new CreateLobbyCommandHandler(db, TestServices.Mapper(), _mediator).Handle(new CreateLobbyCommand
        {
            CreatorUserId = creatorId,
            Name = "Host",
            PicksPerTeam = 1,
            GameIds = [Seed.NewGameId()],
            JoinCode = code
        }, default);
    }

    private async Task<LobbyEntity> LobbyAsync(Guid id)
    {
        await using var db = fixture.CreateContext();
        return await db.Lobbies.SingleAsync(l => l.Id == id);
    }

    private async Task EndAsync(Guid id)
    {
        await using var db = fixture.CreateContext();
        (await db.Lobbies.SingleAsync(l => l.Id == id)).IsActive = false;
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task ANewLobbyGetsARandomFourLetterCode()
    {
        var user = await AccountAsync(isAdmin: false);

        var lobby = await CreateAsync(user.Id);

        Assert.Matches("^[A-Z]{4}$", lobby.JoinCode);
    }

    [Fact]
    public async Task AnAdminCanChooseTheCodeInEitherCase()
    {
        var admin = await AccountAsync(isAdmin: true);
        var code = UnusedCode();

        var lobby = await CreateAsync(admin.Id, $" {code.ToLowerInvariant()} ");

        Assert.Equal(code, lobby.JoinCode);
        Assert.Equal(code, (await LobbyAsync(lobby.Id)).JoinCode);
    }

    [Fact]
    public async Task OnlyAnAdminCanChooseTheCode()
    {
        var user = await AccountAsync(isAdmin: false);

        await Assert.ThrowsAsync<ForbiddenException>(() => CreateAsync(user.Id, UnusedCode()));
    }

    [Theory]
    [InlineData("ABC")]
    [InlineData("ABCDE")]
    [InlineData("AB1D")]
    [InlineData("ÀBCD")]
    public async Task AChosenCodeIsFourLetters(string code)
    {
        var admin = await AccountAsync(isAdmin: true);

        await Assert.ThrowsAsync<ValidationException>(() => CreateAsync(admin.Id, code));
    }

    [Fact]
    public async Task ALiveLobbyKeepsItsCode()
    {
        var admin = await AccountAsync(isAdmin: true);
        var code = UnusedCode();
        var live = await CreateAsync(admin.Id, code);

        var error = await Assert.ThrowsAsync<ValidationException>(() => CreateAsync(admin.Id, code));

        Assert.Contains("live lobby", error.Message);
        Assert.Equal(code, (await LobbyAsync(live.Id)).JoinCode);
    }

    [Fact]
    public async Task AnEndedLobbysCodeCanBeUsedAgain()
    {
        var admin = await AccountAsync(isAdmin: true);
        var code = UnusedCode();
        var lastYear = await CreateAsync(admin.Id, code);
        await EndAsync(lastYear.Id);

        var thisYear = await CreateAsync(admin.Id, code);

        Assert.Equal(code, thisYear.JoinCode);
        var renamed = (await LobbyAsync(lastYear.Id)).JoinCode;
        Assert.Matches("^[A-Z]{4}$", renamed);
        Assert.NotEqual(code, renamed);
    }
}
