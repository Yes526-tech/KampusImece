namespace KampusImece.Models.Entities;

public class ActivityParticipation
{
    public Guid Id { get; set; }

    public Guid ActivityId { get; set; }
    public CampusActivity Activity { get; set; } = null!;

    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}
