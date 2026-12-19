# Geliştirme İlerlemesi

Son güncelleme: 2026-12-19

## Faz durumu

| Faz | Durum | Not |
|---|---|---|
| 1 Referans analizi | ✅ | 36 ekran ayrıştırıldı, `docs/REFERENCE_ANALYSIS.md`, `ASSET_MANIFEST.json` |
| 2 Görsel dikey dilim | ✅ | Oynanış ekranı: referans başlık sanatı, canlı fiş/hamle rozeti, 4x4/5x5 tahta, parmakla bağlantı, malzemelerin pizzaya uçuşu, sos/peynir/topping katmanı, kutulama, yeniden doldurma |
| 3 Tam oyun döngüsü | ✅ | Menü → ana sayfa → harita → bölüm tanıtımı (ön güçlendirici) → oyun → TESLİM ET → kurye çıkışı → zafer / hamle bitti / +5 hamle / tekrar |
| 4 İlerleme | ✅ (sanat kısıtlı) | 50 bölüm (veri tabanlı, bot ile doğrulandı), 15 yenileme görevi × 3 seçenek, kurye açma/seçme, dünya turu + kilitli ülkeler |
| 5 Ek sistemler | ✅ | Günlük ödül (7 gün + sandık açma), mağaza, 5 etkinlik, başarımlar, profil, ayarlar, TR/EN |
| 6 Cila ve test | 🟡 | 34 otomatik test; 3 ekran oranında görsel QA. Gerçek cihaz FPS ölçümü yapılmadı |

## Ekran listesi (40) → uygulama

01 Splash (Boot) · 02 Yükleme (Preload) · 03 Ana menü · 04 Restoran ana sayfa · 05 Harita · 06–07 Bölüm tanıtımı + güçlendirici seçimi · 08 Öğretici (Bölüm 1, 2, 6, 11, 16, 21, 26, 31, 36, 38, 41, 50) · 09 4x4 · 10 5x5 (31+) · 11 Kombo · 12 Buz · 13 Kilit · 14 Sos · 15 Sipariş tamamlama · 16 Kurye teslimi · 17 Zafer · 18 Başarısızlık · 19 Ekstra hamle · 20 Duraklatma · 21 Ayarlar · 22 Günlük ödül · 23 Mağaza · 24 Kurye koleksiyonu · 25 Kurye detayı · 26 Kurye açıldı · 27 VIP sipariş · 28 Dev sipariş · 29 Yenileme · 30 Görev listesi · 31 Dekorasyon seçimi · 32 Yenileme tamam · 33 Dünya haritası · 34 Ülke kilidi · 35 Yoğun saat · 36 Kurye yarışı · 37 Şefin görevi · 38 Sandık açma · 39 Profil · 40 Başarımlar

## Bot simülasyonu (bölüm kazanma oranı, güçlendiricisiz açgözlü bot, 12 tohum)

Tüm bölümler ≥%75; öğretici tahtalar %100. Ayrıntı: `npm test` çıktısındaki `bot win rates` satırı.

## Bilinen sınırlamalar (dürüst durum)

1. **Sanat çözünürlüğü**: Tüm sprite ve arka planlar referans mockup'lardan ~2x büyütülerek çıkarıldı; yüksek çözünürlüklü master değil. Görüntü bu yüzden hafif yumuşak.
2. **Piko animasyonu**: Şeffaf/riglenmiş karakter sanatı yok. Piko sahne sanatının parçası; oyun içinde "mutlu" pozla çapraz geçiş, sonuç ekranlarında üzgün/kutlama pozları var. Göz kırpma, nefes, kanat hareketi ve 16 durumun çoğu **eksik sanat** bekliyor.
3. **Diğer kuryeler** oynanış başlığında görünmez (başlık sanatında Piko var); kuryeler koleksiyon/etkinlik ekranlarında referans sanatıyla gösterilir. Miso'nun %10 bahşiş bonusu uygulanır; diğer yetenekler etkinlik modlarıyla eşleştirildi.
4. **Restoran katmanları**: 3 aşamalı arka plan (harap → hazırlık → yenilenmiş) + 3 gerçek tabela seçeneği; ışık/bitki/çeşme/açılış prosedürel efekt. Diğer görevlerin 3'er seçeneği için hizalı katman sanatı yok (manifest: `restaurant_layers`).
5. **Harita**: Referans harita karosu tekrarlanır; içinde baked düğüm/kilit kalıntıları bulunur, canlı düğümler üstüne çizilir. Numarasız harita sanatı gerekli.
6. **Arka planlar**: Referans panellerindeki baked metin/sayıların üstü canlı UI ile örtülür; çok uzun ekranlarda üst boşluk yumuşatılmış gökyüzü uzantısıyla doldurulur.
7. **Ek malzemeler** (yeşil biber, soğan, mısır, sarımsak, mozzarella, ananas, tavuk, sucuk) tanımlı değil — sanat yok.
8. Bölüm 2–6 (ABD … Fransa) yalnızca önizleme/kilit ekranı; oynanamaz olarak işaretli.
9. Ekran görüntüleri oturum içinde tarayıcıda alındı ama diske kaydedilmedi; `npm run dev` ile her ekran açılabilir.
10. FPS gerçek cihazda ölçülmedi. Ses efektleri WebAudio ile sentezlenir (dosya yok).
11. PNG sprite'lar henüz texture atlas'ta değil; toplam varlık ~13 MB (arka planlar WebP).

## Sonraki adımlar (öneri)

- Yüksek çözünürlüklü master sanatların üretimi (manifest `missing` listesi) — kod yolları hazır, aynı dosya adlarıyla değiştirmek yeterli.
- Texture atlas paketleme + sonraki bölümler için tembel yükleme.
- Capacitor Android/iOS paketleme ve cihaz performans ölçümü.
