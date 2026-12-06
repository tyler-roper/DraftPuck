using DraftPuck.Application.Features.Games;

namespace DraftPuck.Application.Features.Lobbies.Picks;

public class BotPicksReadyNotificationHandler(IDbContext dbContext, IMediator mediator) : INotificationHandler<BotPicksReadyNotification>
{
    public async Task Handle(BotPicksReadyNotification notification, CancellationToken ct)
    {
        var game = notification.Game;
        var gameId = game.Id;
        // Deliberately not limited to the picking window: bots pick as soon as rosters are complete, before members can,
        // so they never compete with members for players.
        // Bots follow the same closing rule as members (the final poll still announces complete rosters).
        if (game.IsPickingClosed) return;

        // This runs on every poll (every 10 seconds during live games), so only load lobbies where a bot still has
        // picks left for this game. Once every bot is full, this is a single query that returns nothing.
        // Lobbies with auto-picking turned off are skipped: their host picks for the bots.
        var lobbies = await dbContext.Lobbies
            .Where(l => l.IsActive
                && l.IsBotAutoPickingEnabled
                && l.GameIds.Contains(game.Id)
                && l.LobbyMembers.Any(m => m.IsBot
                    && !m.IsRemoved
                    && m.LobbyMemberPicks.Count(p => p.IsActive && p.GameId == game.Id) < l.PicksPerTeam * 2))
            .Include(l => l.LobbyMembers)
                .ThenInclude(lm => lm.LobbyMemberPicks)
            .AsNoTracking()
            .ToListAsync(ct);

        var announcements = new List<BotPicksMadePayload>();

        foreach (var lobby in lobbies)
        {
            var botPicks = new List<BotGamePicks>();
            var allPicks = lobby.LobbyMembers
                .SelectMany(lm => lm.LobbyMemberPicks)
                .Where(pick => pick.IsActive && pick.GameId == game.Id);

            var pickedPlayerIds = allPicks.Select(pick => pick.PlayerId).ToHashSet();
            var bots = lobby.LobbyMembers.Where(lm => lm.IsBot && !lm.IsRemoved).ToList();

            foreach (var bot in bots)
            {
                var homePicksCount = allPicks.Count(p => p.LobbyMemberId == bot.Id
                                                         && p.IsActive
                                                         && p.TeamId == game.HomeTeam.Id);
                var awayPicksCount = allPicks.Count(p => p.LobbyMemberId == bot.Id
                                                         && p.IsActive
                                                         && p.TeamId == game.AwayTeam.Id);

                int homeRemaining = lobby.PicksPerTeam - homePicksCount;
                int awayRemaining = lobby.PicksPerTeam - awayPicksCount;

                if (homeRemaining <= 0 && awayRemaining <= 0)
                    continue;

                var made = 0;
                for (int i = 0; i < homeRemaining; i++)
                    if (MakeBotPick(bot, game, game.HomeTeam, pickedPlayerIds)) made++;

                for (int i = 0; i < awayRemaining; i++)
                    if (MakeBotPick(bot, game, game.AwayTeam, pickedPlayerIds)) made++;

                // Bots fill all their picks for a game at once, so one that already had some is replacing lost picks.
                if (made > 0)
                    botPicks.Add(new BotGamePicks(bot, made, IsReplacement: homePicksCount + awayPicksCount > 0));
            }

            if (botPicks.Count > 0)
                announcements.Add(new BotPicksMadePayload(lobby, game, botPicks, bots.Count));
        }

        await dbContext.SaveChangesAsync(ct);

        foreach (var announcement in announcements)
        {
            await mediator.Publish(new LobbyStateChangedNotification(new LobbyStateChangedPayload(announcement.Lobby.JoinCode)), ct);
            await mediator.Publish(new BotPicksMadeNotification(announcement), ct);
        }
    }

    /// <summary>Adds one pick for the bot from the team's available players; false if none are left.</summary>
    private bool MakeBotPick(LobbyMemberEntity bot, GameDto game, GameTeamDto team, HashSet<int> alreadyPicked)
    {
        // Bots pick from the same players members can (no goalies, who'd sit at the bottom of a list sorted by goals).
        var players = team.Roster.Where(player => player.IsPickable).ToList();
        var availablePlayers = players.Where(player => !alreadyPicked.Contains(player.Id)).OrderByDescending(player => player.Goals).ToList();
        if (availablePlayers.Count == 0) return false;

        // Bots created before pick styles were required may have none; fall back to the default strategy.
        var strategy = GetStrategy(bot.BotPickStyle ?? BotPickStyle.Best, availablePlayers.Count);
        var (start, end, fallback) = strategy;

        var preferred = availablePlayers
            .Skip(start)
            .Take(end - start + 1)
            .ToList();

        PlayerDto picked;

        if (preferred.Count > 0)
        {
            picked = RandomPick(preferred);
        }
        else
        {
            picked = fallback switch
            {
                BotFallbackPickStrategy.BestAvailable =>
                    availablePlayers.First(),

                BotFallbackPickStrategy.BestBelowRange =>
                    players
                        .Skip(end + 1)
                        .Where(p => availablePlayers.Select(p => p.Id).Contains(p.Id))
                        .DefaultIfEmpty(availablePlayers.Last())
                        .First(),

                BotFallbackPickStrategy.WorstAboveRange =>
                    players
                        .Take(start + 1)
                        .Where(p => availablePlayers.Select(p => p.Id).Contains(p.Id))
                        .DefaultIfEmpty(availablePlayers.First())
                        .Last(),

                BotFallbackPickStrategy.WorstAvailable =>
                    availablePlayers.Last(),

                BotFallbackPickStrategy.Random =>
                    RandomPick(availablePlayers),

                _ => availablePlayers.First()
            };
        }

        alreadyPicked.Add(picked.Id);

        dbContext.LobbyMemberPicks.Add(new LobbyMemberPickEntity
        {
            LobbyMemberId = bot.Id,
            GameId = game.Id,
            PlayerId = picked.Id,
            TeamId = team.Id
        });

        return true;
    }

    private static (int Start, int End, BotFallbackPickStrategy Fallback)
        GetStrategy(BotPickStyle style, int rosterCount)
        => style switch
        {
            // "Best": Pick best available player, always
            BotPickStyle.Best =>    (0, 0, BotFallbackPickStrategy.BestAvailable),

            // "Good": Pick randomly from 1 through 5. If none available, pick best remaining.
            BotPickStyle.Good =>    (0, 5, BotFallbackPickStrategy.BestAvailable),

            // "Average": Pick randomly between 5 and 10. If none available, pick best below 10.
            BotPickStyle.Average => (5, 10, BotFallbackPickStrategy.BestBelowRange),

            // "Bad": Pick randomly from the 5 worst players. If none available, pick worst available.
            BotPickStyle.Bad =>     (rosterCount - 6, rosterCount - 1, BotFallbackPickStrategy.WorstAvailable),

            // "Worst": Pick worst available player, always
            BotPickStyle.Worst =>   (rosterCount - 1, rosterCount - 1, BotFallbackPickStrategy.WorstAvailable),
            
            // "Random": Pick randomly from all available players
            BotPickStyle.Random =>  (0, rosterCount - 1, BotFallbackPickStrategy.Random),
            _ => (0, 0, BotFallbackPickStrategy.BestAvailable)
        };

    private static PlayerDto RandomPick(List<PlayerDto> players)
    {
        var i = Random.Shared.Next(players.Count);
        return players[i];
    }
}

