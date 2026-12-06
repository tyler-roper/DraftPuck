using DraftPuck.Infrastructure.Nhl.MappingProfiles;

namespace DraftPuck.Tests.Infrastructure;

public class NhlMappingHelpersTests
{
    [Theory]
    [InlineData("FUT", GameState.Upcoming)]
    [InlineData("PRE", GameState.Upcoming)] // warmups still count as before the game
    [InlineData("LIVE", GameState.Live)]
    [InlineData("CRIT", GameState.Live)]
    [InlineData("FINAL", GameState.Final)]
    [InlineData("OFF", GameState.Final)]
    public void MapsGameStates(string nhlState, GameState expected)
    {
        Assert.Equal(expected, NhlMappingHelpers.MapGameState(nhlState));
    }

    [Theory]
    [InlineData("REG", PeriodType.Regulation)]
    [InlineData("OT", PeriodType.Overtime)]
    [InlineData("SO", PeriodType.Shootout)]
    public void MapsPeriodTypes(string nhlType, PeriodType expected)
    {
        Assert.Equal(expected, NhlMappingHelpers.MapPeriodType(nhlType));
    }

    [Theory]
    [InlineData("12:34", 12, 34)]
    [InlineData("00:05", 0, 5)]
    [InlineData("", 0, 0)]
    [InlineData("END", 0, 0)]
    [InlineData("1:2:3", 0, 0)]
    public void ParsesTimeRemaining(string time, int minutes, int seconds)
    {
        Assert.Equal(minutes, NhlMappingHelpers.MapMinutesRemaining(time));
        Assert.Equal(seconds, NhlMappingHelpers.MapSecondsRemaining(time));
    }

    [Theory]
    [InlineData("goal", PlayType.Goal)]
    [InlineData("penalty", PlayType.Penalty)]
    [InlineData("game-end", PlayType.GameEnd)]
    [InlineData("something-new", PlayType.Unknown)]
    public void MapsPlayTypes(string nhlType, PlayType expected)
    {
        Assert.Equal(expected, NhlMappingHelpers.MapPlayType(nhlType));
    }

    private static PlayDto Play(PlayType type, int home = 0, int away = 0, PeriodType periodType = PeriodType.Regulation)
        => new() { Type = type, HomeScore = home, AwayScore = away, PeriodType = periodType };

    [Fact]
    public void EveryPlayCarriesTheScoreAsOfTheLastGoal()
    {
        // The NHL sends a score only with goals; a period's end came through as 0–0 in a 3–3 game.
        List<PlayDto> plays =
        [
            Play(PlayType.PeriodStart),
            Play(PlayType.Goal, home: 1, away: 0),
            Play(PlayType.Penalty),
            Play(PlayType.Goal, home: 1, away: 1),
            Play(PlayType.PeriodEnd),
            Play(PlayType.PeriodStart)
        ];

        NhlMappingHelpers.FillRunningScores(plays);

        Assert.Equal([(0, 0), (1, 0), (1, 0), (1, 1), (1, 1), (1, 1)], plays.Select(p => (p.HomeScore, p.AwayScore)));
    }

    [Fact]
    public void ShootoutGoalsDontChangeTheRunningScore()
    {
        List<PlayDto> plays =
        [
            Play(PlayType.Goal, home: 3, away: 3),
            Play(PlayType.PeriodEnd),
            Play(PlayType.Goal, periodType: PeriodType.Shootout),
            Play(PlayType.PeriodEnd, periodType: PeriodType.Shootout)
        ];

        NhlMappingHelpers.FillRunningScores(plays);

        Assert.Equal((3, 3), (plays[3].HomeScore, plays[3].AwayScore));
    }
}
