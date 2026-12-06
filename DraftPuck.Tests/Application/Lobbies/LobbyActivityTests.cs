using System.ComponentModel.DataAnnotations;
using DraftPuck.Application.Common.Exceptions;
using DraftPuck.Application.Features.Games;
using DraftPuck.Application.Features.Lobbies;
using DraftPuck.Application.Features.Lobbies.Drinks;
using DraftPuck.Application.Features.Lobbies.Management;
using DraftPuck.Application.Features.Lobbies.Messages;
using DraftPuck.Application.Features.Lobbies.Picks;
using Microsoft.Extensions.Options;

namespace DraftPuck.Tests.Application.Lobbies;

/// <summary>Removing picks, assigning drinks, chat, and deactivating stale lobbies.</summary>
[Collection(DatabaseCollection.Name)]
public class LobbyActivityTests(DatabaseFixture fixture)
{
    private readonly IMediator _mediator = Substitute.For<IMediator>();
    private readonly IGameCache _gameCache = Substitute.For<IGameCache>();

    private sealed record Setup(int GameId, string Code, LobbyMemberEntity Host, LobbyMemberEntity Member, LobbyMemberEntity Other, LobbyMemberPickEntity MemberPick);

    /// <summary>A lobby with a host, a member who has one pick, and another member.</summary>
    private async Task<Setup> SetupAsync(GameState gameState = GameState.Upcoming)
    {
        var gameId = Seed.NewGameId();
        _gameCache.GetGameByIdAsync(gameId).Returns(TestGames.Create(gameId, DateTime.UtcNow, gameState));

        await using var db = fixture.CreateContext();
        var seed = new Seed(db);
        var (lobby, host) = seed.Lobby([gameId]);
        var member = seed.Member(lobby);
        var other = seed.Member(lobby);
        var pick = seed.Pick(member, gameId, TestGames.HomeTeamId, TestGames.HomePlayer(0));
        await db.SaveChangesAsync();
        return new Setup(gameId, lobby.JoinCode, host, member, other, pick);
    }

    private async Task RemovePickAsync(Setup s, Guid userId)
    {
        await using var db = fixture.CreateContext();
        await new RemovePickCommandHandler(db, _mediator, _gameCache).Handle(new RemovePickCommand { Code = s.Code, PickId = s.MemberPick.Id, UserId = userId }, default);
    }

    private async Task<bool> PickIsActiveAsync(Guid pickId)
    {
        await using var db = fixture.CreateContext();
        return (await db.LobbyMemberPicks.SingleAsync(p => p.Id == pickId)).IsActive;
    }

    // --- Remove pick ---

    [Fact]
    public async Task MembersCanRemoveTheirOwnPickBeforePuckDrop()
    {
        var s = await SetupAsync(GameState.Upcoming);

        await RemovePickAsync(s, s.Member.UserId);

        Assert.False(await PickIsActiveAsync(s.MemberPick.Id));
        await _mediator.Received(1).Publish(Arg.Any<PickRemovedNotification>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task MembersCannotRemoveTheirPickOnceTheGameStarts()
    {
        var s = await SetupAsync(GameState.Live);

        await Assert.ThrowsAsync<ForbiddenException>(() => RemovePickAsync(s, s.Member.UserId));
        Assert.True(await PickIsActiveAsync(s.MemberPick.Id));
    }

    [Fact]
    public async Task MembersCannotRemoveSomeoneElsesPick()
    {
        var s = await SetupAsync();

        await Assert.ThrowsAsync<ForbiddenException>(() => RemovePickAsync(s, s.Other.UserId));
        Assert.True(await PickIsActiveAsync(s.MemberPick.Id));
    }

    [Fact]
    public async Task TheHostCanRemoveAnyPickEvenDuringTheGame()
    {
        var s = await SetupAsync(GameState.Live);

        await RemovePickAsync(s, s.Host.UserId);

        Assert.False(await PickIsActiveAsync(s.MemberPick.Id));
    }

    [Fact]
    public async Task SiteAdminsCanRemoveAnyPick()
    {
        var s = await SetupAsync(GameState.Live);
        UserEntity admin;
        await using (var db = fixture.CreateContext())
        {
            admin = await SeedAccounts.AccountAsync(db, isAdmin: true);
        }

        await RemovePickAsync(s, admin.Id);

        Assert.False(await PickIsActiveAsync(s.MemberPick.Id));
    }

    [Fact]
    public async Task TheLobbyTellsEachViewerWhetherTheyCanRemoveAnyPick()
    {
        var s = await SetupAsync();
        UserEntity admin;
        await using (var db = fixture.CreateContext())
        {
            admin = await SeedAccounts.AccountAsync(db, isAdmin: true);
        }

        async Task<bool> CanManageAllPicks(Guid userId)
        {
            await using var db = fixture.CreateContext();
            var lobby = await new GetLobbyByCodeQueryHandler(db, TestServices.Mapper()).Handle(new GetLobbyByCodeQuery { Code = s.Code, UserId = userId }, default);
            return lobby.CanManageAllPicks;
        }

        Assert.True(await CanManageAllPicks(s.Host.UserId));
        Assert.True(await CanManageAllPicks(admin.Id));
        Assert.False(await CanManageAllPicks(s.Member.UserId));
        Assert.False(await CanManageAllPicks(Guid.NewGuid()));
    }

    // --- Assign drink ---

    private async Task<Guid> AwardDrinkAsync(LobbyMemberPickEntity pick)
    {
        await using var db = fixture.CreateContext();
        var drink = new DrinkEntity { Id = Guid.NewGuid(), LobbyMemberPickId = pick.Id, EventId = Random.Shared.Next() };
        db.Drinks.Add(drink);
        await db.SaveChangesAsync();
        return drink.Id;
    }

    private async Task AssignAsync(Setup s, Guid assignerUserId, Guid drinkId, Guid recipientMemberId, string? message = null)
    {
        await using var db = fixture.CreateContext();
        await new AssignDrinkCommandHandler(db, TestServices.Mapper(), _mediator).Handle(new AssignDrinkCommand
        {
            Code = s.Code,
            AssignerUserId = assignerUserId,
            DrinkId = drinkId,
            RecipientLobbyMemberId = recipientMemberId,
            Message = message
        }, default);
    }

    [Fact]
    public async Task MembersHandOutDrinksTheirPicksEarned()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);

        await AssignAsync(s, s.Member.UserId, drinkId, s.Other.Id);

        await using var check = fixture.CreateContext();
        var drink = await check.Drinks.SingleAsync(d => d.Id == drinkId);
        Assert.Equal(s.Other.Id, drink.RecipientLobbyMemberId);
        Assert.NotNull(drink.Assigned);
    }

    [Fact]
    public async Task ADrinkCanComeWithAMessage()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);

        await AssignAsync(s, s.Member.UserId, drinkId, s.Other.Id, "  That's for\n the Oilers goal.  ");

        await using var check = fixture.CreateContext();
        Assert.Equal("That's for the Oilers goal.", (await check.Drinks.SingleAsync(d => d.Id == drinkId)).Message);
        await _mediator.Received().Publish(Arg.Is<DrinkAssignedNotification>(n => n.Data.Drink.Message == "That's for the Oilers goal."), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ATooLongMessageIsRefusedAndTheDrinkStaysUnassigned()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);

        await Assert.ThrowsAsync<ValidationException>(() =>
            AssignAsync(s, s.Member.UserId, drinkId, s.Other.Id, new string('x', DrinkMessages.MaxLength + 1)));

        await using var check = fixture.CreateContext();
        Assert.Null((await check.Drinks.SingleAsync(d => d.Id == drinkId)).RecipientLobbyMemberId);
    }

    [Fact]
    public async Task NobodyElseCanHandOutYourDrink()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);

        await Assert.ThrowsAsync<NotFoundException>(() => AssignAsync(s, s.Other.UserId, drinkId, s.Other.Id));
        await Assert.ThrowsAsync<NotFoundException>(() => AssignAsync(s, s.Host.UserId, drinkId, s.Other.Id));
    }

    [Fact]
    public async Task ADrinkCanOnlyBeHandedOutOnce()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);
        await AssignAsync(s, s.Member.UserId, drinkId, s.Other.Id);

        await Assert.ThrowsAsync<ValidationException>(() => AssignAsync(s, s.Member.UserId, drinkId, s.Host.Id));
    }

    [Fact]
    public async Task DrinksCanOnlyGoToCurrentMembersOfTheLobby()
    {
        var s = await SetupAsync();
        var drinkId = await AwardDrinkAsync(s.MemberPick);
        LobbyMemberEntity outsider;
        await using (var db = fixture.CreateContext())
        {
            var seed = new Seed(db);
            var (otherLobby, _) = seed.Lobby([s.GameId]);
            outsider = seed.Member(otherLobby);
            await db.SaveChangesAsync();
        }

        await Assert.ThrowsAsync<NotFoundException>(() => AssignAsync(s, s.Member.UserId, drinkId, outsider.Id));
    }

    // --- Chat ---

    [Fact]
    public async Task MembersCanSendMessagesButOutsidersCannot()
    {
        var s = await SetupAsync();

        async Task Send(Guid userId, string message)
        {
            await using var db = fixture.CreateContext();
            await new SendLobbyMessageCommandHandler(db, _mediator, _gameCache).Handle(new SendLobbyMessageCommand { Code = s.Code, UserId = userId, Message = message }, default);
        }

        await Send(s.Member.UserId, "Go team");
        await Assert.ThrowsAsync<NotFoundException>(() => Send(Guid.NewGuid(), "Let me in"));

        await using var check = fixture.CreateContext();
        Assert.Equal("Go team", Assert.Single(await check.Messages.Where(m => m.LobbyMember.Lobby.JoinCode == s.Code).ToListAsync()).Message);
    }

    [Fact]
    public async Task AMessageKeepsTheIdItsDeviceChoseAndIsSavedOnce()
    {
        // The sending device shows the message straight away and knows it by this ID when the push comes back; the
        // sender's other devices (a phone and a PC) add it like anyone else's.
        var s = await SetupAsync();
        var id = Guid.NewGuid();

        async Task Send(Guid userId, string message)
        {
            await using var db = fixture.CreateContext();
            await new SendLobbyMessageCommandHandler(db, _mediator, _gameCache).Handle(new SendLobbyMessageCommand { Id = id, Code = s.Code, UserId = userId, Message = message }, default);
        }

        await Send(s.Member.UserId, "Go team");
        await Send(s.Member.UserId, "Go team"); // a retry
        await Assert.ThrowsAsync<BadRequestException>(() => Send(s.Other.UserId, "Not yours"));

        await using var check = fixture.CreateContext();
        var saved = Assert.Single(await check.Messages.Where(m => m.LobbyMember.Lobby.JoinCode == s.Code).ToListAsync());
        Assert.Equal((id, "Go team"), (saved.Id, saved.Message));
        await _mediator.Received(1).Publish(Arg.Is<MessageSentNotification>(n => n.Data.Message.Id == id), Arg.Any<CancellationToken>());
    }

    // --- Quoting the feed ---

    private sealed record FeedSetup(Setup Lobby, Guid OwnEventId, Guid LobbyWideEventId, Guid OtherLobbysEventId, int GoalId);

    /// <summary>
    /// A lobby whose feed has one of its own events, an event for every lobby, and a goal in its game; plus another
    /// lobby's event. The lobby is dated in the past, so the lobby-wide event shows up in no other test's feed.
    /// </summary>
    private async Task<FeedSetup> SetupFeedAsync()
    {
        var s = await SetupAsync(GameState.Live);
        var game = TestGames.Create(s.GameId, DateTime.UtcNow, GameState.Live);
        var goal = TestGames.Goal(playId: 51, period: 1, timeInPeriod: "05:00", TestGames.HomePlayer(0), TestGames.HomeTeamId);
        game.Plays.Add(goal);
        _gameCache.GetGameByIdAsync(s.GameId).Returns(game);

        var created = new DateTime(2001, 2, 3, 18, 0, 0, DateTimeKind.Utc);
        await using var db = fixture.CreateContext();
        var lobby = await db.Lobbies.SingleAsync(l => l.JoinCode == s.Code);
        lobby.Created = created;
        var (otherLobby, _) = new Seed(db).Lobby([s.GameId]);

        LobbyEventEntity Event(Guid? lobbyId) => new()
        {
            Id = Guid.NewGuid(),
            LobbyId = lobbyId,
            Title = "Drink Awarded",
            Text = "Someone earned a drink.",
            LobbyEventType = LobbyEventType.DrinkAwarded,
            TimeUtc = created.AddHours(1),
            Created = created.AddHours(1)
        };
        var (own, lobbyWide, others) = (Event(lobby.Id), Event(null), Event(otherLobby.Id));
        db.LobbyEvents.AddRange(own, lobbyWide, others);
        await db.SaveChangesAsync();
        return new FeedSetup(s, own.Id, lobbyWide.Id, others.Id, goal.Id);
    }

    private async Task SendQuoteAsync(Setup s, string message, MessageQuoteDto quote)
    {
        await using var db = fixture.CreateContext();
        await new SendLobbyMessageCommandHandler(db, _mediator, _gameCache)
            .Handle(new SendLobbyMessageCommand { Id = Guid.NewGuid(), Code = s.Code, UserId = s.Member.UserId, Message = message, Quote = quote }, default);
    }

    [Fact]
    public async Task AMessageCanQuoteAnythingInTheLobbysFeed()
    {
        var f = await SetupFeedAsync();

        await SendQuoteAsync(f.Lobby, "Our event", new() { LobbyEventId = f.OwnEventId });
        await SendQuoteAsync(f.Lobby, "Everyone's event", new() { LobbyEventId = f.LobbyWideEventId });
        await SendQuoteAsync(f.Lobby, "Called it", new() { GameId = f.Lobby.GameId, PlayId = f.GoalId });

        await using var db = fixture.CreateContext();
        var lobby = await new GetLobbyByCodeQueryHandler(db, TestServices.Mapper())
            .Handle(new GetLobbyByCodeQuery { Code = f.Lobby.Code, UserId = f.Lobby.Other.UserId }, default);
        var quotes = lobby.Members.SelectMany(m => m.Messages).ToDictionary(m => m.Message, m => m.Quote);
        Assert.Equal((f.OwnEventId, null, null), Parts(quotes["Our event"]));
        Assert.Equal((f.LobbyWideEventId, null, null), Parts(quotes["Everyone's event"]));
        Assert.Equal((null, f.Lobby.GameId, f.GoalId), Parts(quotes["Called it"]));

        static (Guid?, int?, int?) Parts(MessageQuoteDto? q) => (q?.LobbyEventId, q?.GameId, q?.PlayId);
    }

    [Fact]
    public async Task AMessageCanQuoteAPlayFromAnyOfTheDaysGames()
    {
        // The feed shows every game of the day, including ones nobody in the lobby picked from.
        var f = await SetupFeedAsync();
        var otherGameId = Seed.NewGameId();
        var otherGame = TestGames.Create(otherGameId, DateTime.UtcNow, GameState.Live);
        otherGame.Plays.Add(TestGames.Goal(playId: 8, period: 2, timeInPeriod: "01:00", TestGames.AwayPlayer(0), TestGames.AwayTeamId));
        _gameCache.GetGameByIdAsync(otherGameId).Returns(otherGame);

        await SendQuoteAsync(f.Lobby, "Elsewhere tonight", new() { GameId = otherGameId, PlayId = 8 });

        await using var db = fixture.CreateContext();
        var saved = await db.Messages.SingleAsync(m => m.LobbyMember.Lobby.JoinCode == f.Lobby.Code);
        Assert.Equal((otherGameId, 8), (saved.QuotedGameId, saved.QuotedPlayId));
    }

    [Fact]
    public async Task AMessageWithoutAQuoteHasNone()
    {
        var s = await SetupAsync();
        await using (var db = fixture.CreateContext())
            await new SendLobbyMessageCommandHandler(db, _mediator, _gameCache)
                .Handle(new SendLobbyMessageCommand { Code = s.Code, UserId = s.Member.UserId, Message = "Plain" }, default);

        await using var check = fixture.CreateContext();
        var lobby = await new GetLobbyByCodeQueryHandler(check, TestServices.Mapper())
            .Handle(new GetLobbyByCodeQuery { Code = s.Code, UserId = s.Member.UserId }, default);
        Assert.Null(Assert.Single(lobby.Members.SelectMany(m => m.Messages)).Quote);
    }

    [Fact]
    public async Task AQuoteMustBeOneItemFromTheLobbysFeed()
    {
        var f = await SetupFeedAsync();
        var gameId = f.Lobby.GameId;
        MessageQuoteDto[] refused =
        [
            new() { LobbyEventId = f.OtherLobbysEventId },               // another lobby's event
            new() { LobbyEventId = Guid.NewGuid() },                     // no such event
            new() { GameId = Seed.NewGameId(), PlayId = f.GoalId },      // a game we don't have
            new() { GameId = gameId, PlayId = 999 },                     // no such play
            new() { GameId = gameId },                                   // a game but no play
            new() { LobbyEventId = f.OwnEventId, GameId = gameId, PlayId = f.GoalId }, // two items at once
            new() { LobbyEventId = f.OwnEventId, MessageId = Guid.NewGuid() },         // a feed item and a message
            new()                                                        // nothing
        ];

        foreach (var quote in refused)
            await Assert.ThrowsAsync<BadRequestException>(() => SendQuoteAsync(f.Lobby, "Look", quote));

        await using var db = fixture.CreateContext();
        Assert.False(await db.Messages.AnyAsync(m => m.LobbyMember.Lobby.JoinCode == f.Lobby.Code));
    }

    // --- Replying to a message ---

    private async Task<Guid> SendAsync(Setup s, Guid userId, string text, MessageQuoteDto? quote = null)
    {
        var id = Guid.NewGuid();
        await using var db = fixture.CreateContext();
        await new SendLobbyMessageCommandHandler(db, _mediator, _gameCache)
            .Handle(new SendLobbyMessageCommand { Id = id, Code = s.Code, UserId = userId, Message = text, Quote = quote }, default);
        return id;
    }

    [Fact]
    public async Task AReplyQuotesAMessageAndNamesWhoItRepliesTo()
    {
        var s = await SetupAsync();
        var original = await SendAsync(s, s.Other.UserId, "Oilers in 5");

        var reply = await SendAsync(s, s.Member.UserId, "Not a chance", new() { MessageId = original });

        await using var db = fixture.CreateContext();
        var lobby = await new GetLobbyByCodeQueryHandler(db, TestServices.Mapper())
            .Handle(new GetLobbyByCodeQuery { Code = s.Code, UserId = s.Host.UserId }, default);
        Assert.Equal(original, lobby.Members.SelectMany(m => m.Messages).Single(m => m.Id == reply).Quote?.MessageId);
        // The member being replied to hears about it like a mention.
        await _mediator.Received(1).Publish(
            Arg.Is<MessageSentNotification>(n => n.Data.Message.Id == reply && n.Data.RepliedToMemberId == s.Other.Id),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task QuotingYourOwnMessageRepliesToNobody()
    {
        var s = await SetupAsync();
        var original = await SendAsync(s, s.Member.UserId, "Oilers in 5");

        var followUp = await SendAsync(s, s.Member.UserId, "Calling it now", new() { MessageId = original });

        await _mediator.Received(1).Publish(
            Arg.Is<MessageSentNotification>(n => n.Data.Message.Id == followUp && n.Data.RepliedToMemberId == null),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task AReplyMustQuoteAMessageInTheLobbysChat()
    {
        var s = await SetupAsync();
        var elsewhere = await SetupAsync();
        var otherLobbysMessage = await SendAsync(elsewhere, elsewhere.Member.UserId, "Wrong room");
        var deleted = await SendAsync(s, s.Other.UserId, "Never mind");
        await using (var db = fixture.CreateContext())
        {
            (await db.Messages.SingleAsync(m => m.Id == deleted)).IsDeleted = true;
            await db.SaveChangesAsync();
        }

        foreach (var messageId in new[] { otherLobbysMessage, deleted, Guid.NewGuid() })
            await Assert.ThrowsAsync<BadRequestException>(() => SendAsync(s, s.Member.UserId, "Look", new() { MessageId = messageId }));
    }

    [Fact]
    public async Task OnlyMembersSeeTheChatWhenViewingALobby()
    {
        var s = await SetupAsync();
        await using (var db = fixture.CreateContext())
        {
            db.Messages.Add(new MessageEntity { Id = Guid.NewGuid(), LobbyMemberId = s.Member.Id, Message = "Members only" });
            await db.SaveChangesAsync();
        }

        async Task<LobbyDto> View(Guid userId)
        {
            await using var db = fixture.CreateContext();
            return await new GetLobbyByCodeQueryHandler(db, TestServices.Mapper()).Handle(new GetLobbyByCodeQuery { Code = s.Code, UserId = userId }, default);
        }

        var asMember = await View(s.Other.UserId);
        var asOutsider = await View(Guid.NewGuid());

        Assert.Contains(asMember.Members.SelectMany(m => m.Messages), m => m.Message == "Members only");
        Assert.Empty(asOutsider.Members.SelectMany(m => m.Messages));
        Assert.Equal(asMember.Members.Count, asOutsider.Members.Count); // the join form still sees who's in the lobby
    }

    [Fact]
    public async Task TheLobbyStillNamesMembersWhoAreNoLongerInIt()
    {
        var s = await SetupAsync();
        await using (var db = fixture.CreateContext())
        {
            var other = await db.LobbyMembers.SingleAsync(m => m.Id == s.Other.Id);
            other.IsRemoved = true;
            await db.SaveChangesAsync();
        }

        await using var view = fixture.CreateContext();
        var lobby = await new GetLobbyByCodeQueryHandler(view, TestServices.Mapper()).Handle(new GetLobbyByCodeQuery { Code = s.Code, UserId = s.Member.UserId }, default);

        Assert.DoesNotContain(lobby.Members, m => m.Id == s.Other.Id);
        var former = Assert.Single(lobby.FormerMembers);
        Assert.Equal((s.Other.Id, s.Other.Name), (former.Id, former.Name));
    }

    // --- Stale lobbies ---

    [Fact]
    public async Task DeactivatesLobbiesFromBeforeTodaysCutoff()
    {
        var s = await SetupAsync();
        string oldCode;
        await using (var db = fixture.CreateContext())
        {
            var (old, _) = new Seed(db).Lobby([Seed.NewGameId()]);
            oldCode = old.JoinCode;
            await db.SaveChangesAsync();
            await db.Lobbies.Where(l => l.Id == old.Id).ExecuteUpdateAsync(x => x.SetProperty(l => l.Created, DateTime.UtcNow.AddDays(-2)));
        }

        var mediator = Substitute.For<IMediator>();
        async Task DeactivateAsync()
        {
            await using var db = fixture.CreateContext();
            await new DeactivateStaleLobbiesCommandHandler(db, mediator, Options.Create(new ApplicationOptions()), NullLogger<DeactivateStaleLobbiesCommandHandler>.Instance)
                .Handle(new DeactivateStaleLobbiesCommand(), default);
        }

        await DeactivateAsync();

        await using var check = fixture.CreateContext();
        var oldId = (await check.Lobbies.SingleAsync(l => l.JoinCode == oldCode)).Id;
        Assert.False((await check.Lobbies.SingleAsync(l => l.JoinCode == oldCode)).IsActive);
        Assert.True((await check.Lobbies.SingleAsync(l => l.JoinCode == s.Code)).IsActive);

        // The ended lobby is announced once (it decides The Cup); the next run doesn't announce it again.
        await mediator.Received(1).Publish(Arg.Is<LobbiesEndedNotification>(n => n.LobbyIds.Contains(oldId)), Arg.Any<CancellationToken>());
        mediator.ClearReceivedCalls();
        await DeactivateAsync();
        await mediator.DidNotReceive().Publish(Arg.Is<LobbiesEndedNotification>(n => n.LobbyIds.Contains(oldId)), Arg.Any<CancellationToken>());
    }
}
