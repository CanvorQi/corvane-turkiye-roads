# Corvane: Türkiye Roads

**Sürüm 1.3**, Bihune Games

Türkiye yollarında sakin bir uzun yol oyunu. Polis, görev, süre, para ve hasar yok. Ana yol eski devlet yoluyla İzmir → Isparta → Eğirdir: Selçuk, Aydın, Nazilli, Denizli, Çardak, Dinar, Keçiborlu (oyunda 44,6 km). Keçiborlu'dan sonra Burdur yolu ayrılır; Burdur, Çeltikçi ve Ağlasun üzerinden Isparta'ya bağlanır (oyunda 10,7 km). Dinar'dan sonra Afyon halkası başlar: Sandıklı, Afyonkarahisar, Şuhut, Senirkent ve Uluborlu üzerinden Keçiborlu'dan önce anayola döner (oyunda 22,1 km). Sandıklı ile Şuhut'u dar bir ilçe yolu bağlar (oyunda 2,8 km). Afyonkarahisar'dan sonra Konya halkası ayrılır: Akşehir, Ilgın, Konya, Beyşehir, Şarkikaraağaç ve Gelendost üzerinden Eğirdir'e iner (oyunda 44,4 km). Konya'dan Karaman halkası ayrılır: Çumra ovasından Karaman'a, oradan Güneysınır, Bozkır ve Seydişehir üzerinden Beyşehir'e çıkar (oyunda 29,3 km). Seydişehir'den Antalya halkası ayrılır: Akseki geçidinden Manavgat, Side, Serik ve Antalya'ya iner, Bucak üzerinden Çeltikçi'ye çıkar (oyunda 28,1 km). Güneybatıda üç yol daha var: Aydın'dan Çine, Yatağan, Muğla, Kale ve Tavas üzerinden Denizli'ye (oyunda 23 km); Antalya'dan Likya sahili boyunca Kemer, Finike, Demre, Kaş, Kalkan, Fethiye, Göcek, Ortaca ve Köyceğiz üzerinden Muğla'ya (36,1 km); İzmir'den Manisa, Turgutlu, Salihli, Alaşehir ve Sarıgöl üzerinden Sarayköy'e (21,5 km). Demre ve Sakar geçitlerindeki çok sayıda keskin viraj bu ölçeğe sığmadığı için yerlerinde ikişer geniş viraj var. Batıda dört Ege yolu var: Selçuk'tan Kuşadası ve Söke üzerinden Ortaklar'a (oyunda 5,6 km), İzmir'den Urla, Seferihisar, Gümüldür ve Özdere üzerinden Kuşadası yoluna (11,5 km), Urla'dan Alaçatı ve Çeşme'ye (4,9 km), Alaçatı'dan Ildır, Balıklıova ve Gülbahçe üzerinden Urla yönüne (4,2 km). Yol üç yerde biter: İzmir, Eğirdir ve Çeşme. Açılışta saati ve havayı seçersin; YOLA ÇIK haritayı açar, 50 yerden nereden başlayacağını orada işaretlersin (oklar ya da tıklama, sonra Enter ya da YOLA ÇIK). Varış yoktur, istediğin yöne sürersin.

Dış ve kaput kamerasında radar sol altta durur; sürücü gözünde harita arabanın orta ekranındadır. Eski arabalarda bu, panele takılı bir cihazdır.

Kavşaklardan önce hangi yolun nereye gittiğini yazan yön tabelası, dönüşte ok levhası vardır.

Yol kenarında hayat var: rüzgâr türbinleri ve yel değirmenleri döner, denizde tekneler gezer, kıyıda dalga ve martı sesi duyulur, köylerde koyun sürüleri otlar, tarlada traktör çalışır, yol kenarında karpuz, portakal ve elma tezgâhları kurulur. Trafik kavşaklarda sağa da sola da döner; sola dönen araç karşıdan geleni bekler.

Kütüphane ve derleme adımı yok. Çizim WebGL2 ile yapılır; dokular, modeller ve sesler kodla üretilir.

## Kontroller

| İşlem | Klavye | Gamepad |
| --- | --- | --- |
| Gaz / fren, geri | W / S veya ▲ / ▼ | RT / LT |
| Direksiyon | A / D veya ◀ / ▶ | Sol çubuk |
| Vites büyüt / küçült (manuel arabalar) | E / Q | RB / LB |
| El freni | Boşluk | B |
| Kamera: dış, sürücü, kaput | C | Y |
| Arkaya bak | V | |
| Yola dön | R | X |
| Görüntü: iri, klasik, ince, ultra | G | |
| Harita: aç, kapat | M; radara ya da arabadaki ekrana tıkla | Back |
| Haritada yakınlık / gezme | Z / oklar | |
| Korna (basılı tut) | H | |
| Selektör (basılı tut) | K | |
| Sinyal sol / sağ (dönüşten sonra kendi kapanır) | Z / X | |
| Dörtlü | F | |
| Farlar: otomatik, açık, kapalı | L | R3 |
| Uzun far | J | |
| Silecek: otomatik, açık, kapalı | N | |
| Kontak | I | |
| Radyo: sonraki istasyon | T | L3 |
| Ses | B | |
| Mola | Esc | Start |

Manuel arabada geri vites boşun altındadır: dur, R olana kadar Q'ya bas, gaz ver. Motor stop etmez.

Menülerde ▲ ▼ seçer, ◀ ▶ değiştirir, Enter onaylar; fare ve dokunma da çalışır. Ayarlarda müzik, efekt, radyo sesi, saatin akması, trafik yoğunluğu ve görüntü var. Kırmızı ışıkta geçmenin cezası yok ama diğer araçlar durur.

## Hava, saat, radyo

Hava: değişken, açık, bulutlu, yağmurlu, sisli, kış. Yağmur ve kar yol tutuşunu biraz azaltır, kar yalnız yüksek kesimlerde tutar. Diğer araçlar kötü havada yavaşlar, selektör yapınca sol şeridi boşaltır, dörtlü yakınca seni daha çabuk geçer.

Beş kurgusal istasyon var; müzikleri kod besteler ve çalar: İncir FM, Kekik FM, Neon 90, Çakıl FM, Lavanta FM.

## Arabalar

Hepsi baştan açık. Vites kutusu modele bağlıdır.

| Araba | Tür | Motor | Vites | Çekiş |
| --- | --- | --- | --- | --- |
| Turna Kervan 1.6 | Eski sedan | Benzin | 5 manuel | Arka |
| Raveau Avrupa 1.4 | 90'lar sedanı | Benzin | 5 manuel | Ön |
| Fiora İmbat 1.4 | Ekonomik sedan | Benzin | 5 manuel | Ön |
| Fiora Lodos 1.4 | Aile sedanı | Benzin | 6 manuel | Ön |
| Raveau Breton 1.5 | Hatchback | Dizel | 6 manuel | Ön |
| Kazeno Akari 1.6 | Sportif sedan | Benzin | 5 manuel | Ön |
| Hanaro Boram 1.4 | Şehir hatchback | Benzin | 4 otomatik | Ön |
| Tomari Hikawa 1.8 | Sedan | Hibrit | 6 otomatik | Ön |
| Falkenau Silvan 2.0 | Steyşın | Dizel | 7 otomatik | Dört |
| Marsten Regent 200 | Üst sınıf sedan | Benzin | 7 otomatik | Arka |

Garajdaki ve mola menüsündeki ARAÇ AYARI her araba için ayrı saklanır: tork (-30% ile +60%), vites oranı, lastik, süspansiyon ve direksiyon. FABRİKA AYARI hepsini geri alır.

Harita küçültüldüğü için virajlar gerçektekinden dardır; bu yüzden lastikler hız arttıkça yanlara gerçekte olduğundan fazla tutunur, direksiyon sonuna kadar çevriliyken araba kendiliğinden biraz yavaşlar.

## Çalıştırma

`play.bat` dosyasını aç ya da bu klasörde `npx serve` çalıştır. `index.html` doğrudan açılırsa oyun başlamaz.

## Yapı

- `js/mapdata.js`: gerçek yol ve yükseklik verisi. `node tools/build-map.mjs <çalışma klasörü>` üretir (yaklaşık 800 MB yükseklik verisi indirir, sonra yeniden kullanır), elle düzenlenmez. Anayoldan ya da başka bir yoldan ayrılan yollar aracın `BRANCHES` listesindedir. Yatay ölçek 1:10, dikey 1:3.
- `js/world.js`: yol kesiti, arazi, zemin, yol kenarı, çarpışmalar.
- `js/route.js`: iki yer arasındaki en kısa yol ve sıradaki dönüş.
- `js/physics.js`: SI birimleriyle araç fiziği. `js/cars.js`: araçlar; vites kutusu modele bağlıdır.
- `js/traffic.js`: diğer araçlar ve trafik ışıkları. `js/fleet.js`: araçların modelleri. `js/signs.js`: KGM standardına göre levhalar.
- `js/life.js`: türbinler, değirmenler, tekneler, sürüler ve tarladaki traktörler.
- `js/hud.js`: arayüz ve harita. `js/font.js`: piksel yazı tipi. `js/settings.js`: ayarlar.
- `js/sky.js`: saat, hava ve ışık. `js/radio.js`: istasyonlar ve besteleri. `js/cockpit.js`: araba içleri.
- `js/scenery.js`: dünyanın çizimi. `js/main.js`: oyun döngüsü ve kamera.

Dosya eklerken `sw.js` listesini güncelle. Testler: `node --test`

## Veri ve lisans

- Yol: © OpenStreetMap katkıcıları, [ODbL](https://www.openstreetmap.org/copyright). `js/mapdata.js` içindeki işlenmiş yol verisi de ODbL ile paylaşılır.
- Yükseklik: Copernicus WorldDEM-30 kullanılarak üretilmiştir © DLR e.V. 2010-2014 ve © Airbus Defence and Space GmbH 2014-2018; AB ve ESA tarafından COPERNICUS kapsamında sağlanmıştır, tüm hakları saklıdır.

Araba markaları, modeller, radyo istasyonları, benzinlikler ve dinlenme tesisleri kurgusaldır. Yerleşimlerin yeri gerçek, binaları temsilidir.
