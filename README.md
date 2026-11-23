# Kampüsİmece

Selçuk Üniversitesi kampüs gönüllülük platformu. Öğrenciler ve akademisyenler kirli noktaları haritada bildirir, temizliğe katılır, akademik personelin açtığı etkinliklerde (çevre temizliği, mangal, ücretsiz yemek) buluşur.

## Özellikler

- Tanıtım sayfası (ilk sayfa), kayıt ve giriş
- Kayıtta kullanıcı tipi seçimi: **Öğrenci** (öğrenci numarası) veya **Öğretim Görevlisi** (unvan + `@selcuk.edu.tr` e-posta)
- Harita üzerinde kirlilik bildirimi, katılım, önce/sonra fotoğrafı, liderlik tablosu
- Etkinlikler: yetkili kullanıcılar etkinlik açar, kontenjan ve ücretsiz yemek bilgisi ekler, katılımcılar katılır
- Yönetim paneli: şikayetler, kullanıcılar, ilanlar, etkinlik yetkisi ve yönetici yetkisi verme

## Roller

| Rol | Nasıl olunur | Yapabilecekleri |
|---|---|---|
| Gönüllü (öğrenci) | Kayıt olunca | İlan açma, katılma, etkinliklere katılma |
| Öğretim görevlisi | Kayıtta "Öğretim Görevlisi" seçilir | Yönetici onayından sonra etkinlik açabilir |
| Yönetici (koordinatör) | Yönetim panelinden verilir | Yönetim paneli, tüm moderasyon |

Akademisyen kayıt olduktan sonra yönetici, **Yönetim Paneli > Kullanıcılar** sekmesinde unvanı yazıp **Yetki Ver** der. Dekan gibi birine yönetim paneli erişimi için aynı satırdaki **Yönetim paneli yetkisi ver** bağlantısı kullanılır. Yetki, kullanıcı yeniden giriş yapınca menüye yansır.

## Yerel çalıştırma

Gereksinimler: .NET 8 SDK, PostgreSQL 16.

```bash
dotnet run --launch-profile http
```

- Uygulama varsayılan olarak `http://localhost:10000` adresinde açılır (`PORT` ile değişir).
- Bağlantı: `appsettings.json` içindeki `ConnectionStrings:DefaultConnection` veya `DATABASE_URL`.
- Veritabanı migration'ları açılışta otomatik uygulanır.
- Docker ile: `docker compose up -d`

## Yönetici hesabı ve şifre

Yönetici şifresi **bu depoya yazılmaz** (depo herkese açık). Şifre `ADMIN_PASSWORD` ortam değişkeninden okunur.

- Sunucuda (Render vb.): ortam değişkenleri bölümüne `ADMIN_PASSWORD` ekleyin.
- Yerelde `Development` ortamında değişken yoksa yalnızca geliştirme için varsayılan bir şifre kullanılır (`DbSeeder.cs`).
- Yönetici e-postaları: `admin@kampusimece.com` ve koordinatör olarak tanımlı hesaplar (`DbSeeder.cs`, `AuthController.cs`).
- Şifre değişkeni tanımsız ve ortam `Production` ise yönetici şifresi seed sırasında değiştirilmez.

## Ortam değişkenleri

| Değişken | Açıklama |
|---|---|
| `DATABASE_URL` | PostgreSQL bağlantısı (URI veya standart) |
| `ADMIN_PASSWORD` | Yönetici hesaplarının şifresi |
| `PORT` | Dinlenecek port (varsayılan 10000) |
| `ASPNETCORE_ENVIRONMENT` | `Development` / `Production` |
