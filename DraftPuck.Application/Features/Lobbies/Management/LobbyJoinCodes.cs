using DraftPuck.Application.Common.Exceptions;
using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace DraftPuck.Application.Features.Lobbies.Management;

/// <summary>
/// A lobby's join code: four capital letters, unique across every lobby, live or ended. New lobbies get a random one;
/// an admin can choose one instead (e.g. XMAS for a party).
/// </summary>
public static partial class LobbyJoinCodes
{
    private const string Letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private const int Length = 4;

    /// <summary>A random code no lobby has.</summary>
    public static async Task<string> NewAsync(IDbContext dbContext, CancellationToken ct)
    {
        string code;
        do
        {
            code = new string(Enumerable.Range(0, Length).Select(_ => Letters[Random.Shared.Next(Letters.Length)]).ToArray());
        } while (await dbContext.Lobbies.AnyAsync(l => l.JoinCode == code, ct));

        return code;
    }

    /// <summary>
    /// The code an admin asked for, in capitals. A live lobby keeps its code; an ended one that has it is given a new
    /// random code, so a code can be used again (next year's XMAS). That ended lobby's old links then lead to the new one.
    /// </summary>
    public static async Task<string> ChooseAsync(IDbContext dbContext, Guid userId, string requested, CancellationToken ct)
    {
        if (!await dbContext.Users.AnyAsync(u => u.Id == userId && u.IsAdmin, ct))
            throw new ForbiddenException("Only an admin can choose a lobby's code.");

        var code = requested.Trim().ToUpperInvariant();
        if (!CodePattern().IsMatch(code))
            throw new ValidationException("A lobby code is four letters.");

        var holder = await dbContext.Lobbies.FirstOrDefaultAsync(l => l.JoinCode == code, ct);
        if (holder is { IsActive: true })
            throw new ValidationException($"{code} belongs to a live lobby.");
        if (holder is not null)
        {
            // Saved now, before the new lobby takes the code: the unique index allows one holder at a time.
            holder.JoinCode = await NewAsync(dbContext, ct);
            await dbContext.SaveChangesAsync(ct);
        }

        return code;
    }

    [GeneratedRegex("^[A-Z]{4}$")]
    private static partial Regex CodePattern();
}
