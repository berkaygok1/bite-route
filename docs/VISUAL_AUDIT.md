# Görsel Doğruluk Denetimi (2026-12-19)

Karşılaştırılan: tarayıcıda alınan gerçek oyun ekranları (390×844, 360×640, masaüstü) ↔ referans paneller (`reference/panels`).
Sonuç: **Görsel olarak tamamlanmış değil.** Oynanış mantığı sağlam; görsel katman referansların kesilip büyütülmesine ve
üzerine çizilmiş prosedürel kopyalara dayanıyor. Bu yaklaşım bırakılıp tüm varlıklar sıfırdan üretilecek.

## Kök neden

1. Arka planlar referans mockup'ların kendisi; içlerindeki sabit (baked) UI'nin üstüne canlı UI kapatıldı. Kenarlardan eski
   rozet/sayı/kilit izleri görünüyor (harita, şef görevi, zafer haplarının altı).
2. Sprite'lar 557 px genişliğindeki panellerden kesilip ~2.2x büyütüldü → yumuşak/bulanık kenarlar, JPEG/WebP izleri, keying artıkları.
3. UI malzemeleri Canvas 2D gradyanlarıyla taklit edildi → gerçek bevel, speküler ve ambient occlusion yok.

## Bulgular (önem sırasıyla)

| # | Alan | Referans | Mevcut render | Düzeltme |
|---|---|---|---|---|
| 1 | Karakter (Piko) | Ayrık, ışıklı 3D karakter; 16 ifade | Sahne resminin parçası, animasyonsuz, poz değişimi = resim çapraz geçişi | Blender'da modellenmiş Piko, şeffaf poz render'ları |
| 2 | Arka plan kalitesi | Temiz, yüksek çözünürlük, UI'siz | Baked UI üstüne örtme, bulanık, uzun ekranda yapay gökyüzü uzantısı | UI'siz, 1080×2400 sahne render'ları |
| 3 | Malzemeler | Parlak, keskin, tutarlı ışık | Kesilmiş + büyütülmüş, kenar artıkları, zeytinde mavi halka riski | 512 px 3D render, aynı kamera/ışık |
| 4 | Buton malzemesi/derinliği | Kalın alt ekstrüzyon, parlak cam üst yüz, yumuşak gölge | Düz gradyan + yarı saydam elips | 3D bevel render, nine-slice |
| 5 | Altın çerçeveler | Kalın, metalik, yansımalı | İnce, mat gradyan | Metalik PBR render |
| 6 | Tahta geometrisi | Karo başına belirgin bevel + iç gölge | Düz yuvarlak kare | 3D karo + tahta çerçevesi render'ı |
| 7 | Tipografi | Ekstrüzyonlu, gradyan dolgulu kalın yazı | Lilita One + tek kontur | Başlık yazıları için ekstrüzyon katmanı (bitmap font veya çok katmanlı metin) |
| 8 | Logo / uygulama ikonu | Özgün 3D logo | Mockup'tan kesik; sağ defne aynalanarak tamamlandı | Blender'da 3D logo |
| 9 | Renk doygunluğu / gölgeler | Sıcak güneş, yumuşak gölge | Düz mavi alanlar, gölgesiz panel | Ortak ışık kurulumu, gölge katmanları |
| 10 | Boşluklar | Tahta–buton arası dengeli | Uzun ekranlarda büyük boşluk | Düzen sabitleri yeni varlıklara göre güncellenecek |

## Yapılacak mimari değişiklik

- Görsel katman `src/systems/assets.ts` + `ASSET_MANIFEST.json` üzerinden **anahtar → dosya** eşlemesiyle çalışır; oyun mantığı (`src/core`) hiç değişmez.
- Mockup arka planlarına bağlı `P()` örtme yerleşimleri, UI'siz yeni arka planlarla serbest yerleşime dönecek.
- Her yeni varlık, gerçek render ekran görüntüsüyle tekrar referansa karşı kontrol edilecek.
