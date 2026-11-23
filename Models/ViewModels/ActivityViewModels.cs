using System.ComponentModel.DataAnnotations;

namespace KampusImece.Models.ViewModels;

public class CreateActivityViewModel
{
    [Required(ErrorMessage = "Başlık zorunludur.")]
    [MaxLength(150)]
    [Display(Name = "Etkinlik Başlığı")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Açıklama zorunludur.")]
    [MaxLength(2000)]
    [Display(Name = "Açıklama")]
    public string Description { get; set; } = string.Empty;

    [Required(ErrorMessage = "Buluşma yeri zorunludur.")]
    [MaxLength(200)]
    [Display(Name = "Yer")]
    public string LocationName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Tarih ve saat zorunludur.")]
    [Display(Name = "Tarih / Saat")]
    public DateTime? ScheduledAt { get; set; }

    [Range(1, 5000, ErrorMessage = "Kontenjan 1 ile 5000 arasında olmalıdır.")]
    [Display(Name = "Kontenjan")]
    public int? Capacity { get; set; }

    [Display(Name = "Ücretsiz yemek / ikram var")]
    public bool FreeMealProvided { get; set; }

    [MaxLength(300)]
    [Display(Name = "Yemek açıklaması")]
    public string? MealDescription { get; set; }
}

public class ActivityCardDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string LocationName { get; set; } = string.Empty;
    public DateTime ScheduledAt { get; set; }
    public int? Capacity { get; set; }
    public int ParticipantsCount { get; set; }
    public bool FreeMealProvided { get; set; }
    public string? MealDescription { get; set; }
    public bool IsCancelled { get; set; }
    public string OrganizerName { get; set; } = string.Empty;
    public string? OrganizerTitle { get; set; }
    public Guid OrganizerId { get; set; }
    public bool IsJoined { get; set; }
    public bool IsPast => ScheduledAt < DateTime.Now;
    public bool IsFull => Capacity.HasValue && ParticipantsCount >= Capacity.Value;
}

public class ActivityIndexViewModel
{
    public List<ActivityCardDto> Upcoming { get; set; } = new();
    public List<ActivityCardDto> Past { get; set; } = new();
    public bool CanOrganize { get; set; }
}

public class ActivityDetailsViewModel
{
    public ActivityCardDto Activity { get; set; } = null!;
    public List<string> ParticipantNames { get; set; } = new();
    public bool CanManage { get; set; }
}
