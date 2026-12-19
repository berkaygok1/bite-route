# BITE ROUTE

Mobil öncelikli, dikey (portre) malzeme bağlama bulmacası + restoran yenileme oyunu.
Phaser 3 · TypeScript · Vite · Capacitor uyumlu · çevrimdışı çalışır (varlıklar yüklendikten sonra).

## Kurulum ve komutlar

```powershell
npm install
```
```powershell
npm run dev
```
```powershell
npm test
```
```powershell
npm run build
```
```powershell
npm run preview
```

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu (http://localhost:5173, ağdaki telefondan da açılır) |
| `npm test` | 34 otomatik test (bağlantı, yerçekimi, kilitlenme, engeller, güçlendiriciler, siparişler, kayıt/ekonomi, 50 bölüm bot simülasyonu) |
| `npm run build` | Tip denetimi + üretim derlemesi → `dist/` |
| `npm run assets` | Referanslardan sprite/arka plan çıkarır + `ASSET_MANIFEST.json` üretir |
| `npm run levels` | `src/data/levels/chapter1.json` (50 bölüm) yeniden üretir |
| `npm run cap:sync` | Web derlemesini `android/` projesine kopyalar |

## Proje yapısı

```
reference/            kullanıcının referans sayfaları + 36 ayrıştırılmış ekran (panels/)
tools/                extract-assets.mjs, build-manifest.mjs, generate-levels.mjs
public/assets/        çıkarılan sanat (ingredients, obstacles, boosters, backgrounds, restaurant, ...)
src/core/             render'dan bağımsız oyun mantığı (Board, ConnectionManager, OrderManager, LevelRunner, seededRandom)
src/systems/          SaveManager (sürüm/doğrulama/göç), Localization, AudioManager (sentez SFX) + haptik, assets
src/ui/               prosedürel malzemeler (textures.ts), Button/IconButton/banner/valuePill bileşenleri
src/scenes/           Boot/Preload, MainMenu, Home, LevelMap, LevelIntro, Gameplay, Result, Restaurant, Couriers, Shop, Daily, Settings, WorldTour, Events, Profile
src/data/             bölüm JSON, kurye/yenileme/ülke/başarım tanımları, i18n (tr/en)
src/config/           ekonomi değerleri (hepsi ayarlanabilir)
src/tests/            vitest testleri
docs/                 REFERENCE_ANALYSIS.md (Faz 1 tasarım sistemi)
```

Mantık ve görünüm ayrıdır: `LevelRunner.release(path)` bir `MoveResult` döndürür (toplananlar, efektler, engel vuruşları, yeni taşlar); `GameplayScene` bunu animasyona çevirir.

## Android APK

`android/` Capacitor projesi hazır (dikey kilitli, minSdk 26, targetSdk 37). Gerekli: JDK 21 + Android SDK (`%LOCALAPPDATA%\Android\Sdk`, `android/local.properties`).

```powershell
npm run cap:sync
```
```powershell
$env:JAVA_HOME="C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot"; cd android; .\gradlew.bat assembleDebug
```

Çıktı: `android/app/build/outputs/apk/debug/app-debug.apk`. Play Store için imzalı sürüm (`bundleRelease`) ayrıca bir imza anahtarı ister.

## Oyna

- **iPhone / tarayıcı:** https://berkaygok1.github.io/bite-route/ (Safari → Paylaş → Ana Ekrana Ekle)
- **Android APK:** https://github.com/berkaygok1/bite-route/releases/download/latest/bite-route.apk

## Otomatik APK + web (GitHub Actions)

`main` dalına her push: testler → web derlemesi → APK. Yeni APK, deponun **Releases → latest** sayfasında `bite-route.apk` adıyla aynı bağlantıda güncellenir. Sürüm kodu derleme numarasıdır; tüm derlemeler aynı debug anahtarıyla (`android/app/debug.keystore`) imzalandığı için telefondaki uygulamanın üstüne güncelleme olarak kurulur.

Sanat hattı: `node tools/gen-prompts.mjs` (Codex istemleri) → Codex üretimi → `node tools/install-art.mjs` → `node tools/build-maps.mjs` (harmanlanmış ülke haritaları + düğümler).

İkon/açılış görselleri: `node tools/android-assets.mjs` (logo: `public/assets/ui/logo.png`).

## Oynanış özeti

- Parmağını kaldırmadan aynı malzemeleri bağla (yatay/dikey/çapraz, min. 3). Önceki karoya dönmek geri alır. Geçersiz bağlantı hamle harcamaz.
- 4'lü: bonus altın · 5'li: Pizza Ruleti · 6'lı: Peynir Patlaması · 7+: Altın Malzeme (joker). Kombinasyonlar: rulet+rulet (artı), rulet+peynir (geniş artı), peynir+peynir (5x5), 2 altın (tümü).
- Güçlendiriciler (hamle harcamaz): Rulet (satır), Mıknatıs (tür), Mikser (karıştır), Süper Fırın (pizzayı bitir).
- Engeller: buz (2 kademe), kilit+anahtar, yayılan sos, karton kutu, yanık malzeme, konveyör satır, donmuş fırın.
- Fazla malzeme kilere gider (türe göre 6), sonraki pizzayı besler; taşan kısım altına döner.
- Tahta asla kilitlenmez: geçerli hamle yoksa engeller korunarak ücretsiz karıştırılır.

## Ekonomi (src/config/economyConfig.ts)

Başlangıç 250 altın / 20 elmas / 0 yıldız · ilk kez geçilen bölüm +1 yenileme yıldızı (tekrar oynamak yıldız vermez, %25 altın verir) · +5 hamle = 10 elmas · Rulet 100, Mıknatıs 150, Mikser 200, Süper Fırın 250. Gerçek para ve reklam SDK'sı yoktur.

## Test edilen ekran boyutları

360×640 (9:16), 390×844 (9:19.5) ve masaüstü (ortalanmış 9:16 + bulanık kenar) tarayıcıda görsel olarak kontrol edildi. Mantıksal çözünürlük genişlik 1080, yükseklik cihaz oranına göre 1920–2460.

Ayrıntılı durum ve eksikler: **PROGRESS.md**. Sanat envanteri: **ASSET_MANIFEST.json**.
