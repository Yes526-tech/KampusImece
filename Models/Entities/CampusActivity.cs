using System.ComponentModel.DataAnnotations;

namespace KampusImece.Models.Entities;

/// <summary>
/// Yetkili kişilerin (öğretim görevlisi, dekan vb.) açtığı kampüs etkinliği.
/// Örn: "Yıldız Park'ta çöp toplama + mangal", ücretsiz yemek etkinliği.
/// </summary>
public class CampusActivity
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string LocationName { get; set; } = string.Empty;

    public DateTime ScheduledAt { get; set; }

    /// <summary>Kontenjan. Null ise sınırsız.</summary>
    public int? Capacity { get; set; }

    /// <summary>Katılanlara ücretsiz yemek / ikram verilecek mi?</summary>
    public bool FreeMealProvided { get; set; }

    /// <summary>Yemek detayı (örn: "Mangal, ayran ve meyve ikramı").</summary>
    [MaxLength(300)]
    public string? MealDescription { get; set; }

    public bool IsCancelled { get; set; }

    public Guid OrganizerId { get; set; }
    public AppUser Organizer { get; set; } = null!;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ActivityParticipation> Participations { get; set; } = new List<ActivityParticipation>();
}
