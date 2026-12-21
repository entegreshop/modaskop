# MODASKOP.COM — Dinamik İndirimli E-Ticaret ve Hızlı Satış Platformu

**BİRİNİ SEÇ, İNDİRİMLERİ AÇ!**

MODASKOP, stokları azalmış, bedenleri kırılmış, sezon sonu ve outlet kadın giyim ürünlerinin hızlı ve yüksek dönüşümlü satışını sağlayan modern e-ticaret platformudur.

## Proje Yapısı

```text
modaskop/
  storefront/        # Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Framer Motion, Zustand
  backend/           # Medusa.js v2 + custom dynamic-campaign modülü (FAZ 3)
  packages/          # Paylaşılan kampanya motoru ve tip tanımları
  docs/              # Ek teknik dokümanlar
  tests/             # E2E ve entegrasyon testleri
  docker-compose.yml # PostgreSQL, Redis, Backend ve Storefront servisleri
  .env.example       # Ortam değişkeni şablonu
```

## Hızlı Başlangıç (Storefront — FAZ 1 & FAZ 2)

```bash
cd modaskop/storefront
npm install
npm run test
npm run dev
```

Geliştirme önizleme adresi: `http://localhost:3100`
