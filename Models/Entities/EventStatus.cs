namespace KampusImece.Models.Entities;

public enum EventStatus
{
    Open = 0,
    QuotaFull = 1,
    Completed = 2,
    Cancelled = 3,
    PendingApproval = 4 // Temizlik sonrası fotoğrafı yüklendi, koordinatör onayı bekliyor
}
