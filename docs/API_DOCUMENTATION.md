# MODASKOP — API DOKÜMANTASYONU

## 1. Storefront & Campaign Store API (Public)
> **Güvenlik Kuralı:** Store API yanıtları `costPriceKurus` / `cost_price` veya kâr marjı verilerini **ASLA** döndürmez. `Cache-Control: no-store` ile kişiye özel fiyatların cache'e sızması engellenir.

| Method | Endpoint | Açıklama |
|---|---|---|
| `GET` | `/api/store/campaign` (Medusa: `/store/campaign`) | Aktif kampanya kuralları, gerçek maksimum indirim oranı, mağaza ayarları ve stoklu ürün listesi (maliyet hariç). |
| `GET` | `/store/campaign/status` | Hafif kampanya aktiflik ve minimum eşik sorgusu. |
| `POST` | `/store/campaign/preview` | Sepet satırları için sunucu taraflı korumalı fiyat hesaplaması. |
| `POST` | `/api/store/campaign/quotes` (Medusa: `/store/campaign/quotes`) | Ürün listesi için tek istekte toplu dinamik fiyat simülasyonu (N+1 önlenir). |
| `POST` | `/api/store/orders` | Üyeliksiz hızlı sipariş oluşturma. `idempotencyKey` ile mükerrer sipariş engeller, sunucu taraflı fiyat doğrular, atomik stok düşer, her satır için fiyat/maliyet snapshot'ı kaydeder. |
| `POST` | `/api/payments/paytr/callback` | PayTR sunucu taraflı HMAC-SHA256 imza doğrulama callback'i. |
| `POST` | `/api/analytics/capi` | Meta Conversions API relay + `event_id` deduplication + gerçek huni telemetrisi. |

## 2. Katalog & SEO Uçları
| Method | Endpoint | Açıklama |
|---|---|---|
| `GET` | `/api/feeds/meta.xml` | Meta Commerce Catalog RSS 2.0 XML feed (yalnızca herkese açık normal fiyatlar). |
| `GET` | `/api/feeds/google-merchant.xml` | Google Merchant Center XML feed (yalnızca herkese açık normal fiyatlar). |
| `GET` | `/sitemap.xml` | Ana sayfa ve tüm `/urun/[slug]` SEO sayfalarını içeren dinamik site haritası. |
| `GET` | `/robots.txt` | `/admin` ve `/api/` yollarını taramaya kapatan robots direktifi. |

## 3. Admin API (Yetkili Yönetim)
> Tüm admin API yanıtları `X-Robots-Tag: noindex, nofollow` başlığı ile döner.

| Method | Endpoint | Açıklama |
|---|---|---|
| `GET` | `/api/admin/state` | Tüm kampanya ayarları, maliyetli ürün tablosu, sipariş snapshot'ları, audit loglar ve gerçek analitik kayıtları. |
| `POST` | `/api/admin/state` | Kampanya, mağaza ayarları veya ürün fiyat/maliyet güncelleme (`minimumSellingPriceKurus > regularPriceKurus` ise 400 ile engellenir). |
| `POST` | `/api/admin/campaigns/bulk-update` | Seçili ürünlere toplu `%30-%70` indirim veya taban fiyat güncelleme (`dryRun: true` ile önizleme zorunlu desteklenir). |
| `PATCH` | `/api/admin/orders/:id` | Sipariş durumu, kargo firması ve takip numarası güncelleme. |
| `GET/POST` | `/admin/campaigns` (Medusa v2) | Medusa `dynamic-campaign` modülü kampanya CRUD & audit log uçları. |
| `GET/POST` | `/admin/campaigns/:id/products` | Medusa ürün bazlı maliyet/taban fiyat kural yönetimi. |
| `POST` | `/admin/campaigns/:id/bulk-update` | Medusa toplu indirim önizleme & uygulama ucu. |
| `GET` | `/admin/campaigns/:id/reports` | Medusa gerçek kampanya özet ve değişiklik geçmişi raporu. |
