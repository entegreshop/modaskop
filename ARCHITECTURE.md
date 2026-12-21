# MODASKOP — MİMARİ DOKÜMANTASYON (ARCHITECTURE)

## Genel Mimari
- **Storefront (`storefront/`):** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Framer Motion, Zustand.
- **Backend (`backend/` — FAZ 3):** Medusa.js v2, PostgreSQL (`modaskop`), Redis, `dynamic-campaign` özel modülü.
- **Fiyatlandırma Motoru (`storefront/src/lib/campaign-engine.ts`):** Kuruş tabanlı saf (pure) deterministik hesaplama motoru; FAZ 3'te Medusa backend `dynamic-campaign` modülü ile paylaşımlı olarak sunucu tarafında tek doğruluk kaynağı (single source of truth) haline getirilecektir.

## Güvenlik & Tutarlılık İlkeleri
- Tüm para birimi hesaplamaları tam sayı kuruş (`integer`) üzerinden yapılır.
- Maliyet bilgileri (`cost_price`) Store API üzerinden asla paylaşılmaz.
- Minimum satış fiyatı koruması (`MAX(discounted_price, minimum_selling_price)`) zorunludur; minimum satış fiyatı eksik olan ürünlere otomatik indirim uygulanmaz.
- Örnek kampanya animasyonu tamamen izoledir; gerçek müşteri sepetine veya reklam eventlerine dokunmaz.
