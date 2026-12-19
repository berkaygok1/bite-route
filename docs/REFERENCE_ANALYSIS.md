# Bite Route — Referans Analizi ve Tasarım Sistemi (Faz 1)

12 referans sayfası (`reference/1..12.webp`, 1672×941) her biri 3 portre ekran içerir.
`tools/extract-assets.mjs` bunları **36 ayrı ekrana** böler: `reference/panels/sXX_pY.png` (557×941, ≈9:15.2).

## Ekran envanteri

| Panel | Ekran | Oyundaki karşılığı |
|---|---|---|
| s01_p1 | 4x4 öğretici, BİRLEŞTİR, el işareti | Gameplay (Bölüm 1 düzeni birebir bu tahta) |
| s01_p2 | 4x4 oynanış, iki malzemeli fiş, pizza | Gameplay (ana dikey dilim) |
| s01_p3 | KOMBO x3, pizza ruleti satırı | Gameplay kombo + kesici efekti |
| s02_p1..3 / s05_p1..3 | GÖREVLER, TABELA SEÇ, HARİKA | Restaurant (yenileme, 3 seçenek, kutlama) |
| s03_p1..3 | DÜNYA TURU, AMERİKA, JAPONYA | WorldTour + ülke önizleme |
| s04_p1..3 / s11_p1..3 | BÖLÜM 8 hedef, HAMLE BİTTİ, BÖLÜM TAMAM | LevelIntro, Result (fail/win/+5 hamle) |
| s06_p1..3 | YOĞUN SAAT, KURYE YARIŞI, ŞEFİN GÖREVİ | Events detay ekranları |
| s07_p1..3 | Ana menü, restoran ana sayfa, harita | MainMenu, Home, LevelMap |
| s08_p1..3 | Kurye koleksiyonu, VIP, DEV SİPARİŞ | Couriers, Events (vip/giant) |
| s09_p1..3 | BUZLARI KIR, KİLİDİ AÇ, SOSU TEMİZLE | Gameplay engelleri (Bölüm 11/16/21 düzenleri bu tahtalardır) |
| s10_p1..3 / s12_p1..3 | Günlük ödül, mağaza, ayarlar | Daily, Shop, Settings |

Çelişkilerde öncelik: 4x4 oynanış (s01, s09) > yenileme (s05, s02) > kurye/etkinlik (s06, s08) > dünya turu (s03) > diğerleri.
Örnek: s01 alt bar (çekiç/fırın/roket) ile s09 (çekiç/bomba/değiştir) çelişir; şartname güçlendiricileri (Rulet, Mıknatıs, Mikser, Süper Fırın) esas alındı, s01 yeşil buton stili + s09 sayı rozeti kullanıldı.

## Kompozisyon (oran, 941 yükseklik referansı)

- Üst HUD: %0–6.5 (kronometre hap, altın hap, dişli)
- Kurye + fiş + hamle rozeti: %6–24; pizza/tezgah: %24–37
- Tahta: %42–85 (altın çerçeve, lacivert gömme zemin, yuvarlatılmış karolar, ~%87 genişlik)
- Güçlendiriciler: %87–96, üç eşit yeşil buton
- Menü ekranları: başlık bandı %9–20, ana sahne %20–60, krem paneller %60–85, büyük yeşil buton %86–96

## Malzeme / renk

- Altın çerçeve: `#FFF6B8 → #FFD84A → #F0A81C → #B75C05` dikey, alt kenar koyu.
- Yeşil buton: `#9CFF7A → #3FE04A → #13C832`, alt ekstrüzyon `#007B24`, üstte parlak elips.
- Mavi başlık bandı: `#3C8BF2 → #0B57CC → #05256A`, altın çerçeve, iki yanda defne.
- Krem panel: `#FFFDF4 → #FFF3D5 → #F6DFAE`, koyu lacivert yazı `#0A2A66`.
- Tahta zemini `#0E3A92 → #07235F`, karo `#3A73DA → #0D3080`.
- Tipografi: Lilita One (başlık/buton, Türkçe glif destekli), Fredoka 600/700 (sayılar). Beyaz/fildişi dolgu + lacivert kontur + alt gölge.

## Uygulama stratejisi

1. **Sanat**: Görseller doğrudan kullanıcının referanslarından kesilir, mavi/yeşil/krem zemin flood-fill ile ayıklanır (malzemeler, engeller, güçlendiriciler, ikonlar, kurye portreleri, tabelalar, pizza).
2. **Arka planlar**: Tüm panel kullanılır; üzerindeki statik (baked) UI'nin tam üstüne `P(x,y)` eşlemesiyle **canlı** UI yerleştirilir (sayılar, metinler, butonlar düzenlenebilir/çevrilebilir kalır).
3. **UI malzemeleri**: Butonlar, paneller, bantlar, yıldız, elmas, karo, buz vb. `src/ui/textures.ts` içinde gradyan/bevel/parlama ile prosedürel çizilir ve nine-slice ile ölçeklenir.
4. Eksik sanat `ASSET_MANIFEST.json` → `missing` altında listelidir.
