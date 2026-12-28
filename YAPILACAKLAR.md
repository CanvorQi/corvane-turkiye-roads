# Corvane: Türkiye Roads - Yapılacaklar

Son güncelleme: 28 Aralık 2026, sürüm 1.0

## Değişmeyen kararlar

- Sakin uzun yol oyunu. Polis, görev, süre, para, yakıt, ceza ve hasar yok.
- Ana yol: İzmir → Isparta → Eğirdir, eski devlet yolu üzerinden (Selçuk, Aydın, Nazilli, Denizli, Çardak, Dinar, Keçiborlu). Öbür yollar buna halka olarak bağlanır.
- Ölçek: yatay 1:10, dikey 1:3. Sol altta radar durur, sürücü gözünde harita arabanın ekranındadır, M tam haritayı açar; rakım gösterilmez.
- Bütün arabalar baştan açık. Vites türü (manuel/otomatik) modele bağlı.
- Marka ve logolar kurgusal; gerçekleri izin ister.
- Yol, rakım ve tabela bilgisi gerçek kaynaklardan alınır.

## 1. Ağır sürüş ve Denizli → Çardak rampası (yapıldı)

- [x] Gerçek yol ve rakım verisi, harita üretim aracı
- [x] Ağır araç fiziği: eğim, bozuk zemin, süspansiyon, motor ve vites
- [x] Bölünmüş yol, tek şeritli gidiş-geliş, bozuk asfalt
- [x] İki araba: Fiora Lodos 1.4 (manuel), Marsten Regent 200 (otomatik)
- [x] Dış, sürücü ve kaput kamerası; net ve retro görüntü
- [x] Direksiyon hafifletildi ("çok ağır, dönemiyorum" geri bildirimi)
- [x] Yüksek hızda virajlar: daha çok yan tutuş, daha çabuk direksiyon ("hız yapınca dönüşleri alamıyorum" geri bildirimi)
- [ ] Yeni direksiyonu oynayarak onayla
- [ ] Sesi dinleyerek kontrol et
- [ ] Gamepad ile dene
- [ ] Telefonda dokunmatik kontrolleri dene

## 2. Rotanın tamamı (yapıldı)

- [x] Eski devlet yolunun kesin güzergâhını, mesafesini ve rakım profilini çıkar
- [x] `tools/build-map.mjs` aracını birden fazla yükseklik karosuyla çalışır hale getir
- [x] İzmir → Selçuk: şehir çıkışı, zeytinlikler, kale, Efes
- [x] Aydın → Nazilli: Menderes ovası, incir bahçeleri, kasabalar
- [x] Denizli: şehir geçişi, uzaktan Pamukkale travertenleri
- [ ] Pamukkale sapağı (travertenler görünüyor, giden yol yok)
- [x] Çardak → Dinar: Acıgöl kıyısı, bozkır
- [x] Keçiborlu → Isparta: tepeler, lavanta ve gül bahçeleri
- [x] Köylere giden bozuk asfalt yan yollar
- [x] Başlangıç şehrini seçme
- [x] Uzun haritada açılış süresini, belleği ve kare hızını ölç

## 3. Tabelalar, kasabalar, trafik (yapıldı)

- [x] Tabela renk ve ölçüleri KGM standardından doğrulandı
- [x] Kasaba girişi ve çıkışı, mesafe, yön, hız, viraj, eğim ve dur levhaları
- [ ] Şehir girişinde nüfus (kaynağı henüz seçilmedi)
- [ ] Şehir içinde semt ve cadde levhaları
- [x] Kavşaklar, yaya geçitleri ve trafik ışıkları
- [x] Benzinlik, dinlenme tesisi, çay molası yerleri
- [x] Sakin trafik: otomobil, minibüs, kamyon, otobüs, traktör; yoğunluğu ayarlardan
- [x] Corvane tarzı arayüz: açılış, garaj, ayarlar, mola, kadran, radar
- [x] Tam ekran harita: üç yakınlık, oklarla gezme
- [x] Tesis adları için hızlı marka araması (yayından önce resmî kayıtlardan da bakılmalı)
- [ ] Trafik yoğunluğunu ve menü müziğini oynayarak onayla

## 4. Arabalar (yapıldı)

- [x] 8 araba: Turna Kervan, Fiora Lodos, Raveau Breton, Kazeno Akari, Hanaro Boram, Tomari Hikawa, Falkenau Silvan, Marsten Regent
- [x] İki araba daha: Raveau Avrupa (Renault 19 Europa karşılığı), Fiora İmbat (Fiat Albea karşılığı)
- [x] Garajda araba ve renk seçimi, motor, vites ve çekiş bilgisi
- [x] Aynı arabalar trafikte de geziyor
- [x] Marka adları için hızlı web araması (yayından önce TÜRKPATENT ve EUIPO kayıtlarından da bakılmalı)
- [x] Her arabaya özel ayar: tork, vites oranı, lastik, süspansiyon, direksiyon
- [ ] On arabanın sürüşünü ve sesini oynayarak onayla

## 5. Hava, zaman, radyo (yapıldı)

- [x] Gece ve gündüz, farlar, sokak lambaları
- [x] Açılışta saat ve hava seçimi
- [x] Yağmur, sis, yüksek kesimlerde kar
- [x] Radyo: beş istasyon
- [x] Sekiz arabaya ayrı, ayrıntılı iç mekân
- [x] Sinyal, dörtlü, selektör, uzun far, korna, silecek, kontak
- [x] Sürücü gözünde harita arabanın orta ekranında
- [ ] Radyoyu, kornayı ve yağmur sesini dinleyerek onayla
- [ ] Telefona selektör, uzun far ve kontak düğmesi (şimdilik yalnız klavyede)
- [ ] İstasyon adlarına yayından önce resmî kayıtlardan bak

## 6. Yol ağı

- [x] Halka 3: Keçiborlu → Burdur → Çeltikçi → Ağlasun → Isparta, ayrıca Isparta → Eğirdir
- [x] Kavşaklarda yön tabelaları ve ok levhaları
- [x] Başlangıç yola çıkmadan önce haritadan seçiliyor; varış seçimi ve dönüş uyarısı kaldırıldı
- [x] Trafik kavşaklarda sağa dönüyor
- [ ] Trafik kavşaklarda sola da dönsün
- [x] Harita aracı istenen sayıda yol ve kavşağı kaldırıyor
- [x] Afyon halkası: Dinar → Sandıklı → Afyonkarahisar → Şuhut → Senirkent → Uluborlu → Keçiborlu öncesi
- [x] Sandıklı → Şuhut ilçe yolu
- [x] Karahisar Kalesi, Sandıklı kaplıcası, mermer ocağı, haşhaş tarlaları, kiraz bahçeleri
- [ ] Afyon halkasını oynayarak onayla
- [x] Konya halkası: Afyonkarahisar → Akşehir → Ilgın → Konya → Beyşehir → Şarkikaraağaç → Gelendost → Eğirdir
- [x] Mevlana, Konya tramvayı, Nasreddin Hoca heykeli, Beyşehir Taş Köprü, silolar, buğday tarlaları
- [x] Yol birleşimleri: yuvarlak köşeler, kesintisiz asfalt, dur çizgisi, yuvarlatılmış refüj uçları ("Sandıklı'ya dönerken sorun var" geri bildirimi)
- [x] Konya halkasını ve yeni kavşakları oynayarak onayla
- [x] Karaman halkası: Konya → Çumra → Arıkören → Kılbasan → Karaman → Güneysınır → Bozkır → Seydişehir → Beyşehir
- [x] Çatalhöyük, Binbirkilise, Karaman Kalesi, Seydişehir alüminyum fabrikası, elma bahçeleri, Bozkır bağları
- [ ] Karaman halkasını oynayarak onayla
- [ ] Halka 1: Kuşadası, Söke, Ortaklar
- [ ] Halka 2: Çine, Muğla, Tavas
- [ ] Kavşakları ve Burdur yolunu oynayarak onayla

## Sonrası

- [ ] Rota görevleri (`js/route.js` bunun için duruyor, şimdilik yalnız testler kullanıyor)
- [ ] İzmir - Denizli otoyolu, ikinci güzergâh seçeneği olarak

## Yayınlamadan önce

- [ ] Açılış ekranındaki OpenStreetMap ve Copernicus yazıları yerinde olmalı
- [ ] `js/mapdata.js` içindeki yol verisinin ODbL ile paylaşıldığı README'de yazmalı
- [ ] `sw.js` dosya listesi ve sürümü güncel olmalı
- [ ] `node --test` hatasız bitmeli

## Kaynaklar

- [KGM trafik işaretleme standardı](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/IsaretlerElKitabi/KarayoluTrafikIsaretlemeStandartlari1.pdf)
- [OpenStreetMap lisansı](https://www.openstreetmap.org/copyright)
- [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)
- Yükseklik karosu (Denizli bölgesi): `https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N37_00_E029_00_DEM/Copernicus_DSM_COG_10_N37_00_E029_00_DEM.tif`
