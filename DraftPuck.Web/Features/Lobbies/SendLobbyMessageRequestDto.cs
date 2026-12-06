namespace DraftPuck.Web.Features.Lobbies;

public class SendLobbyMessageRequestDto
{
    /// <summary>Chosen by the sending device, so it can recognize its own message coming back (optional).</summary>
    public Guid? Id { get; set; }

    public string Message { get; set; } = null!;
}
