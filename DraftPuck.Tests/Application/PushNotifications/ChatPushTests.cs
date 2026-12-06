using DraftPuck.Application.Features.PushNotifications;

namespace DraftPuck.Tests.Application.PushNotifications;

/// <summary>Who hears about a chat message on their phone, and how: everyone, or only those it's for.</summary>
[Collection(DatabaseCollection.Name)]
public class ChatPushTests(DatabaseFixture fixture)
{
    private readonly IPushNotificationService _push = Substitute.For<IPushNotificationService>();

    private sealed record Setup(LobbyEntity Lobby, LobbyMemberEntity Sender, LobbyMemberEntity RepliedTo, LobbyMemberEntity Bystander);

    /// <summary>A lobby where everyone but the sender has a phone and hears only about chat that's for them.</summary>
    private async Task<Setup> SetupAsync(NotificationPreference preference = NotificationPreference.Relevant)
    {
        await using var db = fixture.CreateContext();
        var seed = new Seed(db);
        var (lobby, sender) = seed.Lobby([Seed.NewGameId()]);
        var repliedTo = seed.Member(lobby);
        var bystander = seed.Member(lobby);
        (sender.Name, repliedTo.Name, bystander.Name) = ("Sam", "Casey", "Jo");
        foreach (var member in new[] { repliedTo, bystander })
        {
            member.ChatNotificationPreference = preference;
            db.UserDevices.Add(new UserDeviceEntity { UserId = member.UserId, Token = $"token-{member.UserId}", LastSeenUtc = DateTime.UtcNow });
        }
        await db.SaveChangesAsync();
        return new Setup(lobby, sender, repliedTo, bystander);
    }

    private async Task SendAsync(Setup s, string text, Guid? repliedTo)
    {
        await using var db = fixture.CreateContext();
        var message = new MessageEntity { Id = Guid.NewGuid(), LobbyMemberId = s.Sender.Id, Message = text };
        await new MessageSentPushNotificationHandler(_push, db).Handle(new MessageSentNotification(new(s.Lobby, s.Sender, message, repliedTo)), default);
    }

    private Task<int> PushedTo(LobbyMemberEntity member, string title) => _push.Received(1).SendLobbyEventNotification(
        Arg.Any<string>(), title, Arg.Any<string>(), Arg.Is<IReadOnlyCollection<string>>(t => t.Contains($"token-{member.UserId}")),
        Arg.Any<Dictionary<string, string>?>(), Arg.Any<CancellationToken>());

    [Fact]
    public async Task AReplyReachesWhoItRepliesToLikeAMention()
    {
        var s = await SetupAsync();

        await SendAsync(s, "Not a chance", repliedTo: s.RepliedTo.Id);

        await PushedTo(s.RepliedTo, $"{s.Sender.Name} replied to you.");
        // Nobody else hears about a message that isn't for them.
        await _push.Received(1).SendLobbyEventNotification(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<string>(),
            Arg.Any<IReadOnlyCollection<string>>(), Arg.Any<Dictionary<string, string>?>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task AnAtMentionStillReachesWhoItNames()
    {
        var s = await SetupAsync();

        await SendAsync(s, $"@{s.Bystander.Name} you up?", repliedTo: null);

        await PushedTo(s.Bystander, $"{s.Sender.Name} mentioned you.");
    }

    [Fact]
    public async Task NoChatPushesMeansNoReplyPushesEither()
    {
        var s = await SetupAsync(NotificationPreference.None);

        await SendAsync(s, "Not a chance", repliedTo: s.RepliedTo.Id);

        await _push.DidNotReceiveWithAnyArgs().SendLobbyEventNotification(default!, default!, default!, default!);
    }
}
