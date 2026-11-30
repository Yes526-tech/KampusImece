using System.Text;

namespace KampusImece.Services;

public class AiDetectionService : IAiDetectionService
{
    private readonly IWebHostEnvironment _environment;
    private readonly ILogger<AiDetectionService> _logger;

    // Bilinen yapay zeka jeneratörleri, prompt anahtar sözcükleri ve C2PA imzaları
    private static readonly string[] KnownAiSignatures = new[]
    {
        "midjourney",
        "dall-e",
        "dalle",
        "stable diffusion",
        "stablediffusion",
        "comfyui",
        "automatic1111",
        "novelai",
        "civitai",
        "fooocus",
        "invokeai",
        "leonardo.ai",
        "adobe firefly",
        "firefly",
        "bing image creator",
        "copilot designer",
        "flux.1",
        "flux-schnell",
        "flux-dev",
        "grok",
        "c2pa",
        "synthid",
        "generative ai",
        "ai_generated",
        "photoleap",
        "wombo",
        "craiyon",
        "prompt: ",
        "negative_prompt",
        "steps: ",
        "sampler: ",
        "cfg scale:"
    };

    // Gerçek akıllı telefon ve kamera üretici imzaları
    private static readonly string[] KnownCameraMakers = new[]
    {
        "apple", "iphone", "samsung", "xiaomi", "redmi", "huawei", "honor",
        "google", "pixel", "sony", "canon", "nikon", "fujifilm", "oppo", "vivo",
        "oneplus", "motorola", "realme", "lg"
    };

    public AiDetectionService(IWebHostEnvironment environment, ILogger<AiDetectionService> logger)
    {
        _environment = environment;
        _logger = logger;
    }

    public async Task<AiDetectionResult> AnalyzeImageFileAsync(string relativeOrPhysicalPath)
    {
        if (string.IsNullOrWhiteSpace(relativeOrPhysicalPath))
        {
            return new AiDetectionResult
            {
                Verdict = "Görsel Yok",
                Details = "Analiz edilecek görsel dosyası bulunamadı."
            };
        }

        string fullPath = relativeOrPhysicalPath;
        if (!Path.IsPathRooted(fullPath))
        {
            var relativeClean = relativeOrPhysicalPath.TrimStart('/', '\\');
            fullPath = Path.Combine(_environment.WebRootPath, relativeClean);
        }

        if (!File.Exists(fullPath))
        {
            return new AiDetectionResult
            {
                Verdict = "Dosya Bulunamadı",
                Details = "Fiziksel görsel dosyasına ulaşılamadı."
            };
        }

        try
        {
            await using var stream = File.OpenRead(fullPath);
            return await AnalyzeImageAsync(stream, Path.GetFileName(fullPath));
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Görsel analizi sırasında hata oluştu: {Path}", relativeOrPhysicalPath);
            return new AiDetectionResult
            {
                Verdict = "Analiz Edilemedi",
                Details = "Dosya okunurken beklenmeyen bir hata oluştu."
            };
        }
    }

    public Task<AiDetectionResult> AnalyzeImageAsync(Stream imageStream, string fileName)
    {
        var result = new AiDetectionResult();

        if (imageStream == null || imageStream.Length == 0)
        {
            result.Verdict = "Boş Dosya";
            return Task.FromResult(result);
        }

        try
        {
            var originalPosition = imageStream.Position;
            imageStream.Position = 0;

            // Maksimum ilk 512 KB meta veri taraması (EXIF, XMP, PNG Chunks)
            var scanLimit = (int)Math.Min(imageStream.Length, 512 * 1024);
            var buffer = new byte[scanLimit];
            var bytesRead = imageStream.Read(buffer, 0, scanLimit);
            imageStream.Position = originalPosition; // Akışı eski yerine sar

            if (bytesRead <= 0)
            {
                result.Verdict = "Okunamadı";
                return Task.FromResult(result);
            }

            // Metin dizilimi olarak çözümle (ASCII & UTF8)
            var textAscii = Encoding.ASCII.GetString(buffer).ToLowerInvariant();
            var textUtf8 = Encoding.UTF8.GetString(buffer).ToLowerInvariant();

            // 1. Bilinen Yapay Zeka Jeneratör İmzalarını Tara
            foreach (var sig in KnownAiSignatures)
            {
                if (textAscii.Contains(sig) || textUtf8.Contains(sig))
                {
                    result.DetectedMarkers.Add(sig);
                }
            }

            // 2. Kamera ve Donanım EXIF Verisi Kontrolü
            foreach (var maker in KnownCameraMakers)
            {
                if (textAscii.Contains(maker) || textUtf8.Contains(maker))
                {
                    result.HasCameraExif = true;
                    result.CameraModel = char.ToUpper(maker[0]) + maker.Substring(1);
                    break;
                }
            }

            // Standart EXIF başlığı var mı?
            bool hasExifHeader = textAscii.Contains("exif") || textAscii.Contains("http://ns.adobe.com/xap/1.0/");

            // 3. Karar ve Güven Skoru Algoritması
            if (result.DetectedMarkers.Count > 0)
            {
                // Doğrudan yapay zeka imzası bulundu
                result.IsSuspectedAi = true;
                result.ConfidenceScore = Math.Min(70 + (result.DetectedMarkers.Count * 10), 99);
                result.Verdict = "Yapay Zeka Üretimi Tespit Edildi";
                result.Details = $"Meta verilerinde yapay zeka izleri tespit edildi ({string.Join(", ", result.DetectedMarkers)}).";
            }
            else if (result.HasCameraExif)
            {
                // Gerçek kamera veya telefon donanım izi var
                result.IsSuspectedAi = false;
                result.ConfidenceScore = 5; // AI olma ihtimali çok düşük
                result.Verdict = "Doğal Kamera Çekimi";
                result.Details = $"Gerçek çekim donanımı ({result.CameraModel}) EXIF verisi doğrulandı.";
            }
            else if (hasExifHeader)
            {
                // Standart EXIF var ama özel kamera modeli bulunamadı
                result.IsSuspectedAi = false;
                result.ConfidenceScore = 20;
                result.Verdict = "Doğal Çekim (EXIF Mevcut)";
                result.Details = "Görselde temel EXIF yapısı mevcut, bilinen bir yapay zeka imzasına rastlanmadı.";
            }
            else
            {
                // EXIF tamamen soyulmuş / yapay zeka web jeneratörleri genelde ham sRGB üretir
                result.IsSuspectedAi = false;
                result.ConfidenceScore = 40; // Hafif şüphe
                result.Verdict = "Standart Görsel (Meta Veri Yok)";
                result.Details = "Kamera donanım verisi bulunmuyor (mesajlaşma uygulamaları görseli sıkıştırmış veya yapay zeka üretmiş olabilir).";
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Yapay zeka tespit analizinde istisna oluştu.");
            result.Verdict = "Analiz Edilemedi";
            result.Details = "Görsel meta verileri taranırken bir hata oluştu.";
        }

        return Task.FromResult(result);
    }
}
