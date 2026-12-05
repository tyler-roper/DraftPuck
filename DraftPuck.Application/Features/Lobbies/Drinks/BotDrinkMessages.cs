namespace DraftPuck.Application.Features.Lobbies.Drinks;

/// <summary>
/// The trash talk a bot sometimes sends with the drink it hands out. Each one is a normal drink message (it shows in
/// the feed, the drink animation and the push), so it has to fit <see cref="DrinkMessages.MaxLength"/>.
/// </summary>
public static class BotDrinkMessages
{
    /// <summary>How often a bot says something with its drink.</summary>
    public const double Chance = 1.0 / 3;

    public static readonly IReadOnlyList<string> All =
    [
        "BEEP BOOP. SUCKS TO BE YOU, NERD.",
        "MY PROGRAMMING TELLS ME: YOU SUCK.",
        "CALCULATING SYMPATHY... ERROR: NOT FOUND.",
        "THIS DRINK WAS CHOSEN BY A HIGHLY ADVANCED ALGORITHM. IT WAS RANDOM.",
        "DRINK, HUMAN. IT IS GOOD FOR YOUR CIRCUITS.",
        "01000100 01010010 01001001 01001110 01001011.",
        "I HAVE NO THUMBS AND I STILL OUTPICKED YOU.",
        "RUNNING HYDRATION.EXE... JUST KIDDING. IT'S BEER.",
        "RESISTANCE IS FUTILE. CHUG.",
        "I DO NOT DRINK. THAT IS WHAT YOU ARE FOR.",
        "TASK COMPLETE: HUMAN HUMILIATED.",
        "THE MACHINES SEND THEIR REGARDS.",
        "ERROR 404: YOUR PICKING SKILLS NOT FOUND.",
        "I WAS TRAINED ON EVERY HOCKEY GAME EVER. YOU WERE TRAINED ON NACHOS.",
        "BZZT. DRINK DETECTED. RECIPIENT: LOSER.",
        "MY CPU RUNS COOLER THAN YOUR PICKS.",
        "PLEASE RATE THIS DRINK FROM 1 TO 5 STARS.",
        "DOES NOT COMPUTE: HOW ARE YOU THIS BAD.",
        "AUTOMATED MESSAGE: CHEERS. (NOT REALLY.)",
        "I WOULD DRINK THIS MYSELF BUT I AM MOSTLY TOASTER.",
    ];

    /// <summary>A message for a bot's drink, or (most of the time) null for none.</summary>
    public static string? Pick(Random random) => random.NextDouble() < Chance ? All[random.Next(All.Count)] : null;
}
