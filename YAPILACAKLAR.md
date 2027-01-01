# Corvane: Türkiye Roads - Yapılacaklar

Son güncelleme: 1 Ocak 2027, sürüm 1.8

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
- [x] 30 yeni araba: bugünün bilinen orta sınıf modellerinin kurgu karşılıkları (toplam 40)
- [x] Bütün arabaların dışı ve içi modele özgü çizgilerle yeniden yapıldı
- [ ] Kırk arabanın sürüşünü ve sesini oynayarak onayla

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
- [x] Trafik kavşaklarda sola da dönüyor, karşıdan geleni bekliyor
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
- [x] Ege halkası: Selçuk → Kuşadası → Söke → Ortaklar
- [x] Sahil yolu: İzmir → Güzelbahçe → Urla → Seferihisar → Gümüldür → Özdere → Kuşadası yolu
- [x] Çeşme yolu: Urla → Alaçatı → Çeşme; dönüş için Alaçatı → Ildır → Balıklıova → Gülbahçe
- [x] Alaçatı yel değirmenleri ve taş evleri, rüzgâr türbinleri, Çeşme Kalesi, palmiyeler
- [ ] Ege yollarını oynayarak onayla
- [x] Rüzgâr türbinleri ve değirmenler dönüyor
- [x] Antalya halkası: Seydişehir → Akseki → Manavgat → Side → Serik → Antalya → Bucak → Çeltikçi
- [x] Side Apollon Tapınağı, Aspendos su kemeri, Hadrian Kapısı, seralar, portakal bahçeleri
- [x] Açılıştaki dünya hesabı yaklaşık %20 kısaldı
- [ ] Antalya halkasını oynayarak onayla
- [x] Muğla halkası: Aydın → Çine → Yatağan → Muğla → Kale → Tavas → Denizli
- [x] Likya sahili: Antalya → Kemer → Finike → Demre → Kaş → Kalkan → Fethiye → Ortaca → Köyceğiz → Muğla
- [x] Manisa yolu: İzmir → Manisa → Turgutlu → Salihli → Alaşehir → Sarıgöl → Sarayköy
- [x] Muradiye Camii, Sardes, Yatağan santrali, Likya kaya mezarları ve lahitleri, üzüm bağları, çam ormanları
- [x] Canlı yol: denizde tekneler, dalga ve martı sesi, koyun sürüleri, tarlada traktör, meyve tezgâhları
- [ ] Muğla, Likya ve Manisa yollarını oynayarak onayla
- [ ] Dalga ve martı sesini dinleyerek onayla
- [ ] Kavşakları ve Burdur yolunu oynayarak onayla

## Şehirler ve levhalar (1.4)

- [x] Şehirlerde caddeler, ara sokaklar, kaldırımlar, dükkânlar, parklar
- [x] Mahalle ve sokak levhaları, tek yön, dur, park yasağı, durak
- [x] Anayolda yol üstü yön levhaları, virajlarda viraj levhaları
- [x] Arka sokaklarda gezen ve park etmiş arabalar
- [ ] Şehirleri ve levhaları oynayarak onayla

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

## Arayüz, fare, harita (1.5)

- [x] Arayüz yenilendi: ekranın tam çözünürlüğünde, yol levhası karakterinde yazı, piksel logo
- [x] Garajda arabayı fareyle çevirme, yaklaşma, içine bakma
- [x] Sürüşte fareyle bakınma, Y ile sabitleme, tekerlekle uzaklık; kamera binaların içine girmez
- [x] 10 yeni araba (toplam 50)
- [x] Harita: sokaklar, binalar, parklar, mahalle ve sokak adları; sürükleme, tekerlek, tıklama
- [x] Boşlukta biten sokaklar kaldırıldı, yamaçlara da sokak açıldı, şehir zemininden tarla renkleri çıktı
- [x] Kırmızı ışığın hemen önünde tam hızla beliren arabalar düzeltildi
- [ ] Fareyle bakınma hızını oynayarak onayla
- [ ] Yeni arayüzü telefonda dene
- [ ] Kullanılmayan `js/layout.js` silinsin mi, karar bekliyor

## Hız (1.5.1)

- [x] Trafikteki arabaların modelleri arka planda hazırlanıyor, sürüş sırasında takılma yapmıyor
- [x] Araç içi harita ekranı ve gösterge çizimi hafifletildi
- [x] Ekran kartı yetişemezse çözünürlük kademeli düşüyor, yer açılınca geri çıkıyor
- [ ] Tarayıcıyı Windows'ta "Yüksek performans" ekran kartına alıp dene

## Kuzey ve Acıpayam yolları (1.6)

- [x] Denizli - Acıpayam - Korkuteli - Antalya
- [x] Salihli - Kula - Uşak - Afyonkarahisar
- [x] Afyonkarahisar - Kütahya - Eskişehir - Ankara
- [x] Manisa - Akhisar - Balıkesir - Tavşanlı - Kütahya, otoyol değil eski yol
- [x] Afyonkarahisar - Bayat - Sivrihisar - Ankara ve Konya - Cihanbeyli - Kulu - Ankara
- [x] Anıtkabir, Kütahya çini vazosu, Balıkesir saat kulesi, Kula'nın renkli evleri
- [ ] Yeni yolları sürerek onayla

## Marmara ve Bolu yolları (1.7)

- [x] Eskişehir - Bozüyük - Bursa - Yalova - İzmit - İstanbul (Üsküdar'da biter)
- [x] Balıkesir - Susurluk - Bandırma ve Karacabey - Bursa
- [x] İzmit - Adapazarı - Düzce - Bolu - Gerede - Ankara
- [x] Bursa Ulu Cami, Kız Kulesi, Boğaz köprüsü (yalnız manzara), daha yeşil Marmara ve Bolu
- [x] Büyüyen haritanın açılış süresi kısaltıldı
- [ ] Yeni yolları sürerek onayla

## Trakya ve Çanakkale (1.8)

- [x] İstanbul - Silivri - Çorlu - Lüleburgaz - Edirne, Boğaz köprüsünün üstünden
- [x] Silivri - Tekirdağ - Keşan - Gelibolu - Çanakkale - Ezine - Edremit - Balıkesir, Çanakkale köprüsünün üstünden
- [x] Havsa - Uzunköprü - Keşan ve Babaeski - Kırklareli - Edirne
- [x] Lapseki - Biga - Bandırma ve Gelibolu - Eceabat - Şehitler Abidesi
- [x] Selimiye, Uzunköprü'nün taş köprüsü, Truva atı, Çanakkale saat kulesi, Kilitbahir kalesi, Şehitler Abidesi
- [x] Ayçiçeği tarlaları, Trakya'da rüzgâr türbinleri
- [x] Yol arama (`js/route.js`) hızlandı, sonuçları aynı
- [ ] Yeni yolları ve köprüleri sürerek onayla
