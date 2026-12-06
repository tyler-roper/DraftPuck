namespace DraftPuck.Domain.Lobbies;

public partial class MessageEntity
{
    public Guid Id { get; set; }
    public Guid LobbyMemberId { get; set; }
    public string Message { get; set; } = null!;
    public DateTime Sent { get; set; }
    public bool IsDeleted { get; set; } = false;

    // What the message quotes, if anything: a feed item (a lobby event, or a game's play) or another message (a reply).
    // A reference, not a copy, so the quote shows the item as it is now. No foreign keys: plays aren't in the database,
    // lobby events and messages can be deleted, and a quote whose item is gone says so.
    public Guid? QuotedLobbyEventId { get; set; }
    public int? QuotedGameId { get; set; }
    public int? QuotedPlayId { get; set; }
    public Guid? QuotedMessageId { get; set; }

    public LobbyMemberEntity LobbyMember { get; set; } = null!;
}
