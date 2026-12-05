using DraftPuck.Application.Common.Interfaces;
using DraftPuck.Application.Features.Lobbies;

namespace DraftPuck.Application.Features.PushNotifications;

public class DrinkAssignedPushNotificationHandler(IPushNotificationService firebaseService, IDbContext dbContext) : INotificationHandler<DrinkAssignedNotification>
{
    public async Task Handle(DrinkAssignedNotification notification, CancellationToken ct)
    {
        var (lobby, sender, recipient) = (notification.Data.Lobby, notification.Data.Sender, notification.Data.Recipient);
        var quote = notification.Data.Drink.Message is { } message ? $" “{message}”" : "";

        // Each member's settings for this lobby decide whether they hear about it.
        var members = lobby.LobbyMembers
            .Where(lm => !lm.IsBot && lm.UserId != sender.UserId && !lm.IsRemoved)
            .ToDictionary(lm => lm.UserId);

        var userIds = members.Keys.ToList();
        var users = await dbContext.Users
            .Include(u => u.Devices)
            .Where(u => userIds.Contains(u.Id) && u.Devices.Any())
            .ToListAsync(ct);

        // A bot earns its drink and hands it out at once, so there's no separate "drink awarded" push for it
        // (DrinkAwardedPushNotificationHandler): this one says both, and goes to anyone who'd have heard about either.
        var fromBot = sender.IsBot;

        await Parallel.ForEachAsync(users, ct, async (user, _) =>
        {
            var member = members[user.Id];
            var preference = member.DrinkReceivedNotificationPreference;
            var isRecipient = user.Id == recipient.UserId;

            if (!isRecipient && (preference == NotificationPreference.All || (fromBot && member.DrinkAwardedNotificationPreference == NotificationPreference.All)))
            {
                var (title, text) = fromBot
                    ? ("Drink Awarded", $"{sender.Name}'s player scored and they gave {recipient.Name} a drink.{quote}")
                    : ("Drink Assigned", $"Drink assigned to {recipient.Name} by {sender.Name}{quote}");
                var data = new Dictionary<string, string> { { "lobbyEventType", "DrinkAssigned" }, { "isRelevant", "false" } };
                await firebaseService.SendLobbyEventNotification(lobby.JoinCode, title, text, user.PushTokens(), data);
            }
            else if (isRecipient && preference != NotificationPreference.None)
            {
                var text = fromBot ? $"{sender.Name}'s player scored - they gave you a drink!{quote}" : $"{sender.Name} gave you a drink!{quote}";
                var data = new Dictionary<string, string> { { "lobbyEventType", "DrinkAssigned" }, { "isRelevant", "true" } };
                await firebaseService.SendLobbyEventNotification(lobby.JoinCode, "🍺 DRINK 🍺", text, user.PushTokens(), data);
            }
        });
    }
}
