# Maç xG • Android

## İlk APK

1. ZIP'i açın. Yeni bir GitHub deposuna arşivin içindeki dosyaları kök dizinden yükleyin. ZIP'in kendisini yüklemeyin. Gizli .github/workflows/build.yml dosyasının depoda göründüğünü kontrol edin. Mevcut futbol sitenizi değiştirmeniz gerekmez.
2. GitHub'da Actions → Mac xG APK bölümünü açın. main veya master dalına ilk yükleme derlemeyi başlatır. Gerekirse Run workflow seçin. İş akışının elle başlatılabilmesi için varsayılan dalda bulunması gerekir.
3. Yeşil sonuçta Artifacts altındaki MacXG-test-release veya MacXG-release paketini indirin. İçinden APK'yı çıkarıp Android 7.0 veya üstü cihazda açın. Yalnızca kendi deponuzda derlediğiniz paketi kurun. Bir hata olursa başarısız adımın ilk hata satırlarını paylaşın. Anahtar veya parola göndermeyin.

## Kalıcı imza

Dört imza sırrı da yoksa iş akışı her çalıştırmada yeni bir test anahtarı üretir. Bu, release türünde imzalı bir test APK'sıdır. Bir sonraki test sürümünü kurarken eskisini kaldırmanız gerekebilir. Kaldırma önbelleği siler. Düzenli güncellemeler için ilk kurulumdan itibaren aynı kalıcı anahtarı kullanın.

JDK 17 kurulu güvenilir bir bilgisayarda proje dizininin dışında çalıştırın.

```powershell
keytool -genkeypair -storetype JKS -keystore macxg.jks -alias macxg -keyalg RSA -keysize 3072 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path .\macxg.jks).Path)) | Set-Clipboard
```

GitHub → Settings → Secrets and variables → Actions → New repository secret bölümünde dört kayıt oluşturun.

| Ad | Değer |
|---|---|
| KEYSTORE_BASE64 | Panodaki Base64 metni |
| STORE_PASSWORD | Depo parolası |
| KEY_ALIAS | macxg |
| KEY_PASSWORD | Anahtar parolası. Enter ile aynı parolayı seçtiyseniz depo parolasını tekrar yazın. |

Anahtarı ve parolaları çevrimdışı yedekleyin. Depoya eklemeyin. Panoyu temizleyin. Sadece güvendiğiniz kodda derleme çalıştırın. Kısmi yapılandırma derlemeyi durdurur. APK imzası apksigner ile doğrulanmadan yüklenmez.

## Yerel geliştirme

JDK 17, Gradle 8.7, Android SDK 34 ve Build Tools 34.0.0 kullanılır. Gradle Wrapper dahil değildir. GitHub Actions Gradle'ı kendisi kurar. Yerelde Android SDK yolunu ANDROID_HOME ile tanımlayın. Proje kökünde çalıştırın.

```text
node tests/test.cjs
node tests/ui.cjs
gradle :app:assembleDebug
```

İlk iki test yapay verilerle çalışır. Son komut uygulamayı yerel hata ayıklama imzasıyla derler. Aynı paket kimliğine sahip farklı imzalı sürümler üst üste kurulamaz.

## Telefonda kontrol

1. Tanı panelini açın. Süper Lig ve ESPN satırlarında HTTP kodu, bayt, süre ve varsa hata metnini kontrol edin. 0 bir HTTP yanıtı alınamadığını gösterir. Web satırı doğrudan HTML yanıtındaki başlığı okur. Gizli oturum, başlık yakalama veya tekrar kullanma yoktur. 403, 404 ya da boş liste görürseniz Tanı açıldıktan sonra testlerin bitmesini bekleyin. Kopyala ile sonucu veya ekran görüntüsünü gönderin.
2. Dün, Bugün ve Yarın seçeneklerinde İstanbul tarihini kontrol edin. 00.00 civarı maçlar yalnız kendi günlerinde görünmeli. Her ligde komşu tarihler de sorgulanır. Başarılı ve boş bir yanıt tek başına hata sayılmaz. Eksik Sofascore yanıtında o ligde maç yoksa ESPN denenir.
3. Akıllı sırada gerçek xG önceliklidir. Tahmini ve Gerçek sekmelerinde o türe ait değeri olmayan maçlar sona gider. Sıfır geçerli bir değerdir. Hiç değer yoksa lider seçilmez. Halkanın tam turu 5 xG'dir. Büyük değerler sayısal olarak aynen görünür.
4. Sezon toplamları maç sayısına bölünür. Yenen xG için expectedGoalsAgainst veya expectedGoalsConceded aranır. Dört ortalamadan biri yoksa tüm hesap gol verisine döner. ~ bunu gösterir. Gol verisi de eksikse — görünür. ESPN maç takımlarının istatistiklerinde her iki expectedGoals alanı da varsa gerçek xG gösterilir. Bitmiş maçtaki tahmin güncel sezon ortalamalarından hesaplanır, geçmişte kaydedilmiş maç önü tahmini değildir.
5. Canlı maçta uygulamayı açık tutun. Üstteki saatin ve Tanı isteklerinin yenilenmesini kontrol edin. Bitmiş gerçek xG süresiz, canlı xG 90 saniye, sezon 12 saat, yayın 6 saat, liste 115 saniye, küçük logolar 24 saat saklanır. Yenile düğmesi liste önbelleğini atlar. Depolama sınırına ulaşılırsa uyarı gösterilir.
6. Uydu/TV ve Dijital etiketlerine bakın. Varsayılan yayın etiketi, verilen lig eşlemesinin kullanıldığını gösterir. Bu yayın maç bazında doğrulanmamıştır. Logo yoksa baş harf görünür.
7. Sistem WebView bileşeni güncel olmalıdır. Eski Android sürümlerinin ilk WebView sürümleri yeni JavaScript ve CSS özelliklerini desteklemeyebilir.

## Dosyalar

- app/src/main/java/tr/kaya/macxg/MainActivity.java görünür WebView, Java ağ bağlantısı, Base64 yanıtı ve pano köprüsünü içerir.
- app/src/main/assets/index.html arayüz, sıralama kontrolleri ve Tanı panelini içerir.
- app/src/main/assets/data.js URL'ler, önbellek, ayrıştırma ve hesaplamaları içerir.
- app/src/main/res/drawable/icon.xml vektör simgesidir.
- tests klasörü Android gerektirmeyen örnek veri testlerini içerir.


## Canlı liste v2

Günlük fikstürden bağımsız canlı liste sorgusu yapılır. ESPN satırına Sofascore verisi yalnızca lig, başlangıç zamanı ve iki takımın sadeleştirilmiş adları tek bir eşleşme verirse eklenir. Tanı panelinde logo istekleri yer almaz. GitHub bağlantı testi gözlem amaçlıdır. Sonuç telefondan farklı olabilir.

## V3 • Maç bazında takım xG

ESPN maç kimliği, müsabaka kimliği ve iki katılımcının kimlikleri fikstürden okunur. Her iki takım için ayrı istatistik alınır. Yalnızca splits.categories[].stats[] içindeki expectedGoals değeri kullanılır. Rakibin expectedGoalsConceded verisi varsa karşılaştırılır. Fark 0,01 üzerindeyse veya bir takımın xG değeri yoksa gerçek toplam gösterilmez. Tanı panelindeki ESPN takım xG satırları eksik alanları ve bağlantı durumunu gösterir. Gerçek xG sekmesinde veri olmayan maçlar — ile gösterilir. Kapsam lig ve maça göre değişebilir.

## V4 • Süper Lig canlı xG

Birincil kaynaklar maç xG değerini sağlamazsa Süper Lig için 365Scores kullanılır. Lig, başlama zamanı ve iki takım adının tekil eşleşmesi aranır. Maç ve takım kimlikleri, iki takımın Expected Goals alanları ve varsa karşılıklı Expected Goals Conceded kontrol edilir. Eksik veri sıfıra çevrilmez. Maç istatistikleri başlığından mevcut şut, isabet, korner, kart ve topa sahip olma bilgileri açılır. Aynı kaynaktaki artış bir sonraki yenilemeye kadar yeşil gösterilir. Tanı ekranında kullanılan kaynak ve değerler yer alır. Kaynakların erişilebilirliği ülkeden ülkeye değişebilir.

## V5 • GitHub yedeği

Süper Lig için ESPN maç kimliğiyle eşleşen xG çiftleri macxg-data dalındaki günlük snapshots dosyalarında tutulur. Canlı ve tamamlanan maçlar ayrıdır. Her kayıtta yalnızca maç kimliği, ev ve deplasman xG değerleri ve ölçüm zamanı vardır. Telefon bilgileri gönderilmez. GitHub Actions Türkiye saatiyle 11.00–00.59 arasında beş dakikalık aralıklarla çalışacak şekilde ayarlanmıştır. Bir canlı maç varsa iki dakika arayla iki ek ölçüm dener. Zamanlamada gecikmeler olabilir.

Telefonda önce normal kaynaklar denenir. 365Scores zaman aşımından sonra uygulama 15 dakika boyunca yeni doğrudan 365Scores çağrısı yapmadan GitHub yedeğine geçer. Yedekte on dakikadan eski canlı ölçüm kullanılmaz. Toplamın altında ölçüm saati gösterilir. Skor ve diğer sayılar ESPN'den gelir. Güncel çift yoksa Gerçek xG sekmesinde çizgi görünür.

Bu depodaki GitHub adresleri uygulamaya sabitlenmiştir. Başka bir depoda çalıştırırken adresleri ve Java izin listesini güncelleyin ve macxg-data dalını oluşturun. Otomatik yayını durdurmak için Actions ekranından Süper Lig xG yedeği iş akışını devre dışı bırakın.
