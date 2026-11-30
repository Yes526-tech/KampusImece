using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;
using KampusImece.Models.Entities;

namespace KampusImece.Models.ViewModels;

public class CreateReportDto
{
    [Required(ErrorMessage = "Şikayet edilecek ilan belirtilmelidir.")]
    public Guid EventId { get; set; }

    [Required(ErrorMessage = "Lütfen bir şikayet nedeni seçiniz.")]
    [MaxLength(100, ErrorMessage = "Şikayet nedeni en fazla 100 karakter olabilir.")]
    public string Reason { get; set; } = string.Empty;

    [MaxLength(1000, ErrorMessage = "Şikayet açıklaması en fazla 1000 karakter olabilir.")]
    public string? Description { get; set; }
}

public class AdminDashboardViewModel
{
    public int TotalUsersCount { get; set; }
    public int TotalEventsCount { get; set; }
    public int ActiveEventsCount { get; set; }
    public int CompletedEventsCount { get; set; }
    public int PendingReportsCount { get; set; }
    public int ResolvedReportsCount { get; set; }
    public int PendingCleanupsCount { get; set; }

    public List<AdminReportItemDto> Reports { get; set; } = new();
    public List<AdminUserItemDto> Users { get; set; } = new();
    public List<AdminEventItemDto> Events { get; set; } = new();
    public List<AdminCleanupApprovalItemDto> PendingCleanups { get; set; } = new();

    public string ActiveTab { get; set; } = "reports";
}

public class AdminCleanupApprovalItemDto
{
    public Guid EventId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string LocationName { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string? AfterImageUrl { get; set; }
    public string CreatorName { get; set; } = string.Empty;
    public string CleanerName { get; set; } = string.Empty;
    public string CleanerEmail { get; set; } = string.Empty;
    public string CleanerStudentNumber { get; set; } = string.Empty;
    public int CleanerReliability { get; set; }
    public string? CompletionNote { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public int ParticipantsCount { get; set; }
    public KampusImece.Services.AiDetectionResult? AiDetection { get; set; }
}

public class AdminReportItemDto
{
    public Guid ReportId { get; set; }
    public Guid EventId { get; set; }
    public string EventTitle { get; set; } = string.Empty;
    public string EventImageUrl { get; set; } = string.Empty;
    public string EventLocation { get; set; } = string.Empty;
    public string EventCreatorName { get; set; } = string.Empty;
    public string EventCreatorEmail { get; set; } = string.Empty;

    public Guid ReporterUserId { get; set; }
    public string ReporterName { get; set; } = string.Empty;
    public string ReporterEmail { get; set; } = string.Empty;
    public string ReporterStudentNumber { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;
    public string? Description { get; set; }
    public ReportStatus Status { get; set; }
    public string StatusText => Status switch
    {
        ReportStatus.Pending => "İnceleniyor (Beklemede)",
        ReportStatus.Resolved => "Çözüldü (İlan Kaldırıldı)",
        ReportStatus.Dismissed => "Reddedildi / İhlal Yok",
        _ => "Bilinmiyor"
    };

    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? AdminNotes { get; set; }
}

public class AdminUserItemDto
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string StudentNumber { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public bool IsCoordinator { get; set; }
    public bool CanOrganizeActivities { get; set; }
    public string? AcademicTitle { get; set; }
    public int ReliabilityScore { get; set; }
    public int CreatedEventsCount { get; set; }
    public int JoinedEventsCount { get; set; }
    public bool IsKvkkApproved { get; set; }
    public DateTime KvkkApprovedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminEventItemDto
{
    public Guid EventId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string LocationName { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? AfterImageUrl { get; set; }
    public string? CompletionNote { get; set; }
    public string CreatorName { get; set; } = string.Empty;
    public string CreatorEmail { get; set; } = string.Empty;
    public EventStatus Status { get; set; }
    public string StatusText => Status switch
    {
        EventStatus.Open => "Gönüllü Aranıyor",
        EventStatus.QuotaFull => "Kontenjan Doldu",
        EventStatus.PendingApproval => "Onay Bekliyor",
        EventStatus.Completed => "Tamamlandı",
        _ => "İptal"
    };
    public int ParticipantsCount { get; set; }
    public int RequiredVolunteers { get; set; }
    public DateTime ScheduledAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public int ReportsCount { get; set; }
}

public class AdminEditEventViewModel
{
    [Required]
    public Guid Id { get; set; }

    [Required(ErrorMessage = "İlan başlığı zorunludur.")]
    [StringLength(150, ErrorMessage = "Başlık en fazla 150 karakter olabilir.")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Açıklama zorunludur.")]
    [StringLength(2000, ErrorMessage = "Açıklama en fazla 2000 karakter olabilir.")]
    public string Description { get; set; } = string.Empty;

    [Required(ErrorMessage = "Konum adı zorunludur.")]
    [StringLength(150, ErrorMessage = "Konum adı en fazla 150 karakter olabilir.")]
    public string LocationName { get; set; } = string.Empty;

    [Range(-90.0, 90.0, ErrorMessage = "Geçerli bir enlem değeri giriniz.")]
    public double Latitude { get; set; }

    [Range(-180.0, 180.0, ErrorMessage = "Geçerli bir boylam değeri giriniz.")]
    public double Longitude { get; set; }

    [Range(1, 100, ErrorMessage = "Gerekli gönüllü sayısı 1 ile 100 arasında olmalıdır.")]
    public int RequiredVolunteers { get; set; }

    public DateTime ScheduledAt { get; set; }

    public EventStatus Status { get; set; }

    public string? ExistingImageUrl { get; set; }
    public IFormFile? NewImageFile { get; set; }

    public string? ExistingAfterImageUrl { get; set; }
    public IFormFile? NewAfterImageFile { get; set; }
    public bool RemoveAfterImage { get; set; }

    public string? CompletionNote { get; set; }
}
