namespace KampusImece.Services;

public class AiDetectionResult
{
    public bool IsSuspectedAi { get; set; }
    public int ConfidenceScore { get; set; } // 0 - 100%
    public string Verdict { get; set; } = string.Empty; // "Doğal Kamera Çekimi", "Şüpheli (Yapay Zeka İzleri)", "Yapay Zeka Üretimi Tespit Edildi"
    public string Details { get; set; } = string.Empty;
    public List<string> DetectedMarkers { get; set; } = new();
    public bool HasCameraExif { get; set; }
    public string? CameraModel { get; set; }
}

public interface IAiDetectionService
{
    Task<AiDetectionResult> AnalyzeImageAsync(Stream imageStream, string fileName);
    Task<AiDetectionResult> AnalyzeImageFileAsync(string relativeOrPhysicalPath);
}
