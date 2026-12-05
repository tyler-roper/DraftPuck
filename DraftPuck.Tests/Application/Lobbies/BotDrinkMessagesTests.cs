using DraftPuck.Application.Features.Lobbies.Drinks;

namespace DraftPuck.Tests.Application.Lobbies;

public class BotDrinkMessagesTests
{
    /// <summary>A Random that always rolls the same: <paramref name="roll"/> for the chance, the first message.</summary>
    private sealed class FixedRandom(double roll) : Random
    {
        public override double NextDouble() => roll;
        public override int Next(int maxValue) => 0;
    }

    [Fact]
    public void EveryMessageIsAValidDrinkMessage()
    {
        // They're stored and shown like a member's message, so each must pass the same check unchanged.
        foreach (var message in BotDrinkMessages.All)
            Assert.Equal(message, DrinkMessages.Normalize(message));
        Assert.Equal(BotDrinkMessages.All.Count, BotDrinkMessages.All.Distinct().Count());
    }

    [Fact]
    public void ABotOnlySometimesSaysSomething()
    {
        Assert.Equal(BotDrinkMessages.All[0], BotDrinkMessages.Pick(new FixedRandom(BotDrinkMessages.Chance - 0.01)));
        Assert.Null(BotDrinkMessages.Pick(new FixedRandom(BotDrinkMessages.Chance)));
        Assert.Null(BotDrinkMessages.Pick(new FixedRandom(0.99)));
    }
}
