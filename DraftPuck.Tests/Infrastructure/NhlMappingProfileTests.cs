using DraftPuck.Infrastructure.Nhl.Models;

namespace DraftPuck.Tests.Infrastructure;

public class NhlMappingProfileTests
{
    private readonly AutoMapper.IMapper _mapper = TestServices.Mapper();

    [Theory]
    [InlineData(3, "REG", PeriodType.Regulation)]
    [InlineData(4, "OT", PeriodType.Overtime)]
    [InlineData(5, "SO", PeriodType.Shootout)]
    public void LinescorePeriodsKeepTheirType(int number, string nhlType, PeriodType expected)
    {
        // The client labels box-score columns by type; a 4th "regulation" period has no label.
        var period = _mapper.Map<PeriodSummaryDto>(new NhlLinescorePeriod
        {
            PeriodDescriptor = new NhlPeriodDescriptor { Number = number, PeriodType = nhlType },
            Home = 1,
            Away = 2
        });

        Assert.Equal(expected, period.PeriodType);
        Assert.Equal(number, period.Number);
        Assert.Equal((1, 2), (period.HomeGoals, period.AwayGoals));
    }

    [Fact]
    public void PlayerSummariesIncludeTheirPosition()
    {
        var player = _mapper.Map<PlayerSummaryDto>(new NhlPlayerSummary
        {
            PlayerId = 97,
            TeamId = 22,
            FirstName = new NhlDefaultString { Default = "Connor" },
            LastName = new NhlDefaultString { Default = "McDavid" },
            SweaterNumber = 97,
            PositionCode = "C",
            Headshot = ""
        });

        Assert.Equal("C", player.Position);
        Assert.Equal(("Connor", "McDavid", 97), (player.FirstName, player.LastName, player.Number));
    }

    [Fact]
    public void ScheduledGamesIncludeTheCurrentPeriod()
    {
        var summary = _mapper.Map<GameSummaryDto>(new NhlScheduleGame
        {
            Id = 1,
            GameState = "LIVE",
            GameScheduleState = "OK",
            StartTimeUTC = new DateTime(2026, 11, 13, 0, 0, 0, DateTimeKind.Utc),
            HomeTeam = new NhlTeamSummary(),
            AwayTeam = new NhlTeamSummary(),
            PeriodDescriptor = new NhlPeriodDescriptor { Number = 4, PeriodType = "OT" }
        });

        Assert.Equal(4, summary.Period);
        Assert.Equal(PeriodType.Overtime, summary.PeriodType);
    }

    [Fact]
    public void ScheduledGamesWithoutAPeriodYetStartAtZero()
    {
        var summary = _mapper.Map<GameSummaryDto>(new NhlScheduleGame
        {
            Id = 1,
            GameState = "FUT",
            GameScheduleState = "OK",
            HomeTeam = new NhlTeamSummary(),
            AwayTeam = new NhlTeamSummary(),
            PeriodDescriptor = null!
        });

        Assert.Equal(0, summary.Period);
    }

    [Fact]
    public void AGamesPlaysCarryTheScoreAtTheTime()
    {
        // The NHL's period starts and ends have no score of their own; the feed showed "End of 3rd · 0–0" in a 3–3 game.
        NhlPlay Play(int id, string type, NhlPlayDetails? details = null) => new()
        {
            EventId = id,
            TypeDescKey = type,
            TimeInPeriod = "20:00",
            TimeRemaining = "00:00",
            PeriodDescriptor = new NhlPeriodDescriptor { Number = 3, PeriodType = "REG" },
            Details = details!
        };
        var team = (int id) => new NhlTeamSummary { Id = id, Abbrev = "T", CommonName = new() { Default = "T" }, PlaceName = new() { Default = "T" }, Logo = "", DarkLogo = "" };
        var game = new NhlFullGame
        {
            Id = 1,
            GameState = "LIVE",
            Venue = new() { Default = "Rink" },
            TvBroadcasts = [],
            HomeTeam = team(1),
            AwayTeam = team(2),
            Clock = new NhlClock { TimeRemaining = "00:00", InIntermission = true },
            PeriodDescriptor = new NhlPeriodDescriptor { Number = 4, PeriodType = "OT" },
            RosterSpots = [],
            Summary = new NhlGameSummary { Linescore = new NhlLinescore() },
            Plays =
            [
                Play(1, "goal", new NhlPlayDetails { EventOwnerTeamId = 1, HomeScore = 3, AwayScore = 2 }),
                Play(2, "goal", new NhlPlayDetails { EventOwnerTeamId = 2, HomeScore = 3, AwayScore = 3 }),
                Play(3, "period-end"),
                Play(4, "period-start")
            ]
        };

        var mapped = _mapper.Map<GameDto>(game);

        Assert.All(mapped.Plays.Skip(2), p => Assert.Equal((3, 3), (p.HomeScore, p.AwayScore)));
    }
}
