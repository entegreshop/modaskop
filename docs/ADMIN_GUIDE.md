# MODASKOP — ADMİN KULLANIM KILAVUZU

## Erişim
- **Storefront Entegre Yönetim Paneli:** `https://modaskop.com/admin` (Yerel: `http://localhost:3100/admin`)
- **Medusa v2 Admin Extension:** `https://api.modaskop.com/app/modaskop-campaigns`

## 1. Dashboard & Raporlar
- Tüm metrikler (**Toplam Ciro, Sipariş Sayısı, Ortalama Sepet, Sipariş Başına Ürün, Toplam Kampanya İndirimi, Ürün Maliyeti, Tahmini Brüt Katkı, Kalan Stok**) yalnızca gerçek siparişlerden hesaplanır.
- Kampanya Hunisi (**Görüntüleme → İndirim Açan → Satın Alma**) gerçek event kayıtlarından okunur. Sahte istatistik üretilmez.

## 2. Kampanya & Maliyet Yönetimi
- **Minimum Başlangıç Fiyatı (TL):** Varsayılan `1.000 TL`. Bu eşiğin altındaki ürünler tek başına kampanyayı açamaz.
- **Maliyet & Minimum Satış Fiyatı Koruması:**
  - `final_price = MAX(regular_price * (1 - discount / 100), minimum_selling_price)`
  - Minimum satış fiyatı eksik (`boş`) ise o ürüne otomatik indirim uygulanmaz.
  - Minimum satış fiyatı normal satış fiyatından büyükse satır kırmızı işaretlenir ve kayıt engellenir.
- **Toplu İşlemler:** Tablodan ürün seçip **Toplu %30 / %40 / %50 / %60 / %70 (Önizle)** butonuna basıldığında değişiklikler önce önizleme ekranında gösterilir; onaylandığında uygulanır ve **Değişiklik Geçmişi (Audit Log)** kaydı oluşturulur.
- **Minimum Fiyat Hesaplama Yardımcısı:** Ürün maliyeti, kargo, paketleme, komisyon, reklam payı, iade payı, KDV ve hedef katkıya göre doğrulanabilir taban fiyat önerir.

## 3. Stok Tüketme Merkezi
- **Filtreler:** Son 1 / 2 / 3 adet kalanlar, Tek bedeni kalanlar, 30+ / 60+ gündür satılmayanlar, En yüksek stoklular.
- Sistem her ürün için minimum satış fiyatını koruyan güvenli bir indirim oranı önerir.
- Öneriler otomatik yayınlanmaz; admin **Onayla & Uygula** butonuna bastığında aktif olur.

## 4. Siparişler & Kargo Yönetimi
- Her siparişte ürünlerin sipariş anındaki normal fiyatı, kampanya fiyatı, maliyeti ve kampanya başlatıcı bilgisi **snapshot** olarak saklanır (ileride ürün fiyatı değişse bile eski sipariş değişmez).
- Sipariş durumları (`Yeni Sipariş` → `Teslim Edildi` / `İptal` / `İade`) tek tıkla güncellenebilir ve **Excel / CSV Dışa Aktar** ile indirilebilir.

## 5. Ana Sayfa, Ödeme, Kargo & Reklam Ayarları
- Üst duyuru, kargo ücreti, ücretsiz kargo limiti, varsayılan kargo firması (`Yurtiçi`, `DHL/MNG`, `Aras`, `Sürat`, `PTT`, `Kargoist`), Meta Pixel ID, GTM ID ve XML feed linkleri tek ekrandan yönetilir.
