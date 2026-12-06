namespace DraftPuck.Domain.Lobbies;

public partial class MessageEntity
{
    public Guid Id { get; set; }
    public Guid LobbyMemberId { get; set; }
    public string Message { get; set; } = null!;
    public DateTime Sent { get; set; }
    public bool IsDeleted { get; set; } = false;

    // The feed item the message quotes, if any: a lobby event, or a game's play. A reference, not a copy, so the quote
    // shows the item as the feed does. No foreign key: plays aren't in the database, lobby events can be deleted (a
    // member leaving takes theirs), and a quote whose item is gone says so.
    public Guid? QuotedLobbyEventId { get; set; }
    public int? QuotedGameId { get; set; }
    public int? QuotedPlayId { get; set; }

    public LobbyMemberEntity LobbyMember { get; set; } = null!;
}
